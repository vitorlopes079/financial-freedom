import { investmentGain, isValidCivilDate } from "./calculations";

const MONEY_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;
const MAX_MONEY = 9_999_999_999_999.99;

/** Calendar date used to reject future snapshots for this Brazil-only app. */
export const BRAZIL_TIME_ZONE = "America/Sao_Paulo";

export type Snapshot = {
  id: string;
  date: string;
  amount: number;
  contribution: number;
  withdrawal: number;
};

export type SnapshotInputError =
  | "invalid_date"
  | "future_date"
  | "invalid_amount"
  | "invalid_contribution"
  | "invalid_withdrawal";

export type SnapshotCommandError =
  | SnapshotInputError
  | "duplicate_date"
  | "needs_review"
  | "not_found";

export type HistoryRow = Snapshot & { gain: number | null };

export type SnapshotSummary = {
  latest: number | null;
  initial: number | null;
  contributions: number | null;
  withdrawals: number | null;
  gain: number | null;
};

export type SnapshotCommand =
  | {
      type: "save";
      id?: string;
      date: string;
      amount: number;
      contribution: number;
      withdrawal: number;
      acknowledgeReview: boolean;
    }
  | { type: "delete"; id: string; acknowledgeReview: boolean };

export type CommandResult =
  | { ok: true; snapshots: Snapshot[] }
  | {
      ok: false;
      error: SnapshotCommandError;
      duplicateId?: string;
      affectedDates?: string[];
    };

export type SnapshotFormState =
  | { status: "idle" }
  | { status: "saved" | "deleted"; message: string; savedAt: number }
  | { status: "error"; message: string; duplicateId?: string }
  | { status: "needs_review"; message: string; affectedDates: string[] };

export const snapshotMessages = {
  invalid_date: "Informe uma data válida.",
  future_date: "A data não pode ser futura. Projeções não entram no histórico.",
  invalid_amount:
    "Informe o patrimônio total com zero ou mais, e até duas casas decimais.",
  invalid_contribution:
    "Informe os aportes com zero ou mais, e até duas casas decimais.",
  invalid_withdrawal:
    "Informe as retiradas com zero ou mais, e até duas casas decimais.",
  duplicate_date:
    "Já existe um registro nesta data. Edite o registro existente em vez de criar outro.",
  needs_review:
    "Revise os aportes e retiradas dos registros afetados. Os valores não serão redistribuídos:",
  not_found: "Registro não encontrado.",
  unauthorized: "Sua sessão expirou. Entre novamente.",
  save_failed: "Não foi possível salvar o registro.",
  delete_failed: "Não foi possível excluir o registro.",
} as const;

export function failureState(
  result: Extract<CommandResult, { ok: false }>,
): SnapshotFormState {
  if (result.error === "needs_review") {
    const affectedDates = result.affectedDates ?? [];
    const dates = affectedDates.map(formatSnapshotDate).join(", ");
    return {
      status: "needs_review",
      message: `${snapshotMessages.needs_review} ${dates}.`,
      affectedDates,
    };
  }
  if (result.error === "duplicate_date") {
    return {
      status: "error",
      message: snapshotMessages.duplicate_date,
      duplicateId: result.duplicateId,
    };
  }
  return { status: "error", message: snapshotMessages[result.error] };
}

export function civilToday(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function formatSnapshotDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

export function sortSnapshots(snapshots: readonly Snapshot[]): Snapshot[] {
  return [...snapshots].sort((left, right) => left.date.localeCompare(right.date));
}

export function validateSnapshotFields(
  fields: {
    date: string;
    amount: string;
    contribution: string;
    withdrawal: string;
  },
  today: string,
):
  | { ok: true; value: Omit<Snapshot, "id"> }
  | { ok: false; error: SnapshotInputError } {
  const date = fields.date.trim();
  if (!isValidCivilDate(date) || !isValidCivilDate(today)) {
    return { ok: false, error: "invalid_date" };
  }
  if (date > today) return { ok: false, error: "future_date" };

  const amount = parseMoney(fields.amount);
  if (amount === null) return { ok: false, error: "invalid_amount" };
  const contribution = parseMoney(fields.contribution);
  if (contribution === null) return { ok: false, error: "invalid_contribution" };
  const withdrawal = parseMoney(fields.withdrawal);
  if (withdrawal === null) return { ok: false, error: "invalid_withdrawal" };

  return { ok: true, value: { date, amount, contribution, withdrawal } };
}

export function commandFromSaveForm(
  formData: FormData,
  today: string,
):
  | { ok: true; command: Extract<SnapshotCommand, { type: "save" }> }
  | { ok: false; error: SnapshotInputError } {
  const parsed = validateSnapshotFields(
    {
      date: String(formData.get("date") ?? ""),
      amount: String(formData.get("amount") ?? ""),
      contribution: String(formData.get("contribution") ?? ""),
      withdrawal: String(formData.get("withdrawal") ?? ""),
    },
    today,
  );
  if (!parsed.ok) return parsed;

  const id = String(formData.get("id") ?? "").trim();
  return {
    ok: true,
    command: {
      type: "save",
      id: id || undefined,
      ...parsed.value,
      acknowledgeReview: formData.get("acknowledgeReview") === "yes",
    },
  };
}

export function commandFromDeleteForm(
  formData: FormData,
): Extract<SnapshotCommand, { type: "delete" }> {
  return {
    type: "delete",
    id: String(formData.get("id") ?? "").trim(),
    acknowledgeReview: formData.get("acknowledgeReview") === "yes",
  };
}

export function findDuplicate(
  snapshots: readonly Snapshot[],
  date: string,
  ignoreId?: string,
): Snapshot | null {
  return (
    snapshots.find((snapshot) => snapshot.date === date && snapshot.id !== ignoreId) ??
    null
  );
}

/** Chronological history. The earliest snapshot has no gain. */
export function withHistory(snapshots: readonly Snapshot[]): HistoryRow[] {
  const ordered = sortSnapshots(snapshots);
  return ordered.map((snapshot, index) => {
    if (index === 0) return { ...snapshot, gain: null };
    const previous = ordered[index - 1];
    return {
      ...snapshot,
      gain: investmentGain(
        snapshot.amount,
        previous.amount,
        snapshot.contribution,
        snapshot.withdrawal,
      ),
    };
  });
}

export function historyDescending(snapshots: readonly Snapshot[]): HistoryRow[] {
  return withHistory(snapshots).reverse();
}

/**
 * Totals after the baseline. The earliest snapshot has no previous interval,
 * so its contribution and withdrawal are excluded.
 */
export function summarize(snapshots: readonly Snapshot[]): SnapshotSummary {
  const ordered = sortSnapshots(snapshots);
  if (ordered.length === 0) {
    return {
      latest: null,
      initial: null,
      contributions: null,
      withdrawals: null,
      gain: null,
    };
  }

  const afterBaseline = withHistory(ordered).slice(1);
  return {
    latest: ordered[ordered.length - 1].amount,
    initial: ordered[0].amount,
    contributions: afterBaseline.reduce((sum, row) => sum + row.contribution, 0),
    withdrawals: afterBaseline.reduce((sum, row) => sum + row.withdrawal, 0),
    gain:
      afterBaseline.length === 0
        ? null
        : afterBaseline.reduce((sum, row) => sum + (row.gain ?? 0), 0),
  };
}

/**
 * Snapshots whose previous chronological neighbor would change.
 * Their stored cash flows stay put; the user has to review that new interval.
 */
export function snapshotsNeedingReview(
  existing: readonly Snapshot[],
  change:
    | { kind: "insert"; date: string }
    | { kind: "delete"; id: string }
    | { kind: "move"; id: string; date: string },
): Snapshot[] {
  const before = predecessors(existing);
  const after = predecessors(projectChange(existing, change));
  return sortSnapshots(existing).filter((snapshot) => {
    if (!after.has(snapshot.id)) return false;
    return before.get(snapshot.id) !== after.get(snapshot.id);
  });
}

export function evaluateSnapshotCommand(
  existing: readonly Snapshot[],
  command: SnapshotCommand,
  createId: () => string = () => crypto.randomUUID(),
): CommandResult {
  if (command.type === "delete") {
    if (!existing.some((snapshot) => snapshot.id === command.id)) {
      return { ok: false, error: "not_found" };
    }
    const affected = snapshotsNeedingReview(existing, {
      kind: "delete",
      id: command.id,
    });
    if (affected.length > 0 && !command.acknowledgeReview) {
      return reviewResult(affected);
    }
    return {
      ok: true,
      snapshots: existing.filter((snapshot) => snapshot.id !== command.id),
    };
  }

  const duplicate = findDuplicate(existing, command.date, command.id);
  if (duplicate) {
    return { ok: false, error: "duplicate_date", duplicateId: duplicate.id };
  }

  if (command.id) {
    const current = existing.find((snapshot) => snapshot.id === command.id);
    if (!current) return { ok: false, error: "not_found" };
    const affected =
      current.date === command.date
        ? []
        : snapshotsNeedingReview(existing, {
            kind: "move",
            id: command.id,
            date: command.date,
          });
    if (affected.length > 0 && !command.acknowledgeReview) {
      return reviewResult(affected);
    }
    return {
      ok: true,
      snapshots: existing.map((snapshot) =>
        snapshot.id === command.id
          ? {
              id: snapshot.id,
              date: command.date,
              amount: command.amount,
              contribution: command.contribution,
              withdrawal: command.withdrawal,
            }
          : snapshot,
      ),
    };
  }

  const affected = snapshotsNeedingReview(existing, {
    kind: "insert",
    date: command.date,
  });
  if (affected.length > 0 && !command.acknowledgeReview) {
    return reviewResult(affected);
  }

  return {
    ok: true,
    snapshots: [
      ...existing,
      {
        id: createId(),
        date: command.date,
        amount: command.amount,
        contribution: command.contribution,
        withdrawal: command.withdrawal,
      },
    ],
  };
}

function reviewResult(affected: Snapshot[]): CommandResult {
  return {
    ok: false,
    error: "needs_review",
    affectedDates: affected.map((snapshot) => snapshot.date),
  };
}

function predecessors(snapshots: readonly Snapshot[]): Map<string, string | null> {
  const ordered = sortSnapshots(snapshots);
  const map = new Map<string, string | null>();
  ordered.forEach((snapshot, index) => {
    map.set(snapshot.id, index === 0 ? null : ordered[index - 1].id);
  });
  return map;
}

function projectChange(
  existing: readonly Snapshot[],
  change:
    | { kind: "insert"; date: string }
    | { kind: "delete"; id: string }
    | { kind: "move"; id: string; date: string },
): Snapshot[] {
  if (change.kind === "delete") {
    return existing.filter((snapshot) => snapshot.id !== change.id);
  }
  if (change.kind === "move") {
    return existing.map((snapshot) =>
      snapshot.id === change.id ? { ...snapshot, date: change.date } : snapshot,
    );
  }
  return [
    ...existing,
    {
      id: "__new__",
      date: change.date,
      amount: 0,
      contribution: 0,
      withdrawal: 0,
    },
  ];
}

function parseMoney(value: string): number | null {
  const text = value.trim().replace(",", ".");
  if (!MONEY_PATTERN.test(text)) return null;
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount < 0 || amount > MAX_MONEY) return null;
  return amount;
}
