"use client";

import { useActionState, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  getPreviewData,
  getPreviewServerData,
  savePreviewSnapshots,
  subscribePreview,
} from "@/lib/preview/store";
import {
  deleteSnapshotAction,
  saveSnapshotAction,
} from "@/app/(app)/patrimonio/actions";
import { CURRENCY } from "@/lib/finance/constants";
import {
  commandFromDeleteForm,
  commandFromSaveForm,
  evaluateSnapshotCommand,
  failureState,
  findDuplicate,
  formatSnapshotDate,
  historyDescending,
  snapshotMessages,
  snapshotsNeedingReview,
  summarize,
  validateSnapshotFields,
  type Snapshot,
  type SnapshotFormState,
  type SnapshotInputError,
} from "@/lib/finance/snapshots";

const idleState: SnapshotFormState = { status: "idle" };

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: CURRENCY,
});

const fieldClass =
  "h-11 rounded-md border border-zinc-700 bg-zinc-950 px-3 text-base text-zinc-50 outline-none focus:border-zinc-50 disabled:opacity-60";

export function PortfolioPanel({
  initialSnapshots,
  preview = false,
  loadError = false,
}: {
  initialSnapshots: Snapshot[];
  preview?: boolean;
  loadError?: boolean;
}) {
  const previewData = useSyncExternalStore(
    subscribePreview,
    getPreviewData,
    getPreviewServerData,
  );
  const rows = preview ? previewData.snapshots : initialSnapshots;
  const rowsRef = useRef(rows);
  const [session, setSession] = useState<{ mode: "new" } | { mode: "edit"; id: string }>({
    mode: "new",
  });
  const [deleteTarget, setDeleteTarget] = useState<Snapshot | null>(null);
  const [seenSave, setSeenSave] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const previewSave = useCallback(async (_state: SnapshotFormState, formData: FormData) => {
    const parsed = commandFromSaveForm(formData, localToday());
    if (!parsed.ok) return { status: "error" as const, message: snapshotMessages[parsed.error] };
    const planned = evaluateSnapshotCommand(rowsRef.current, parsed.command);
    if (!planned.ok) return failureState(planned);
    rowsRef.current = planned.snapshots;
    savePreviewSnapshots(planned.snapshots);
    return {
      status: "saved" as const,
      message: parsed.command.id
        ? "Registro atualizado neste preview. Nada foi salvo na conta."
        : "Registro criado neste preview. Nada foi salvo na conta.",
      savedAt: Date.now(),
    };
  }, []);

  const previewDelete = useCallback(async (_state: SnapshotFormState, formData: FormData) => {
    const planned = evaluateSnapshotCommand(rowsRef.current, commandFromDeleteForm(formData));
    if (!planned.ok) return failureState(planned);
    rowsRef.current = planned.snapshots;
    savePreviewSnapshots(planned.snapshots);
    return {
      status: "deleted" as const,
      message: "Registro excluído neste preview. Nada foi salvo na conta.",
      savedAt: Date.now(),
    };
  }, []);

  const [saveState, saveAction, savePending] = useActionState(
    preview ? previewSave : saveSnapshotAction,
    idleState,
  );
  const [deleteState, deleteAction, deletePending] = useActionState(
    preview ? previewDelete : deleteSnapshotAction,
    idleState,
  );

  useEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  useEffect(() => {
    if (deleteState.status === "deleted") dialogRef.current?.close();
  }, [deleteState]);

  const saveJustFinished = saveState.status === "saved" && saveState.savedAt !== seenSave;
  if (saveJustFinished) {
    setSeenSave(saveState.savedAt);
    setSession({ mode: "new" });
  }
  if (session.mode === "edit" && !rows.some((row) => row.id === session.id)) {
    setSession({ mode: "new" });
  }

  const editing = saveJustFinished
    ? null
    : session.mode === "edit"
      ? (rows.find((row) => row.id === session.id) ?? null)
      : null;
  const summary = summarize(rows);
  const history = historyDescending(rows);
  const dataKey = rows
    .map((row) => `${row.id}:${row.date}:${row.amount}:${row.contribution}:${row.withdrawal}`)
    .join("|");

  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard label="Patrimônio mais recente" value={summary.latest} />
        <SummaryCard label="Patrimônio inicial" value={summary.initial} />
        <SummaryCard label="Aportes após a base" value={summary.contributions} />
        <SummaryCard label="Retiradas após a base" value={summary.withdrawals} />
        <SummaryCard
          label="Ganhos acumulados"
          value={summary.gain}
          hint={
            rows.length === 0
              ? "Sem registros"
              : rows.length === 1
                ? "O primeiro registro é a base"
                : "Desde o registro inicial"
          }
          emphasize={summary.gain !== null && summary.gain > 0}
        />
      </section>

      <SnapshotForm
        key={`${dataKey}|${editing?.id ?? "new"}|${saveState.status === "saved" ? saveState.savedAt : 0}`}
        editing={editing}
        rows={rows}
        action={saveAction}
        pending={savePending}
        loadError={loadError}
        saveState={saveState}
        onCancel={() => setSession({ mode: "new" })}
        onEdit={(snapshot) => setSession({ mode: "edit", id: snapshot.id })}
      />

      {loadError ? (
        <p role="alert" className="text-sm text-red-400">
          Não foi possível carregar o histórico. Recarregue a página antes de alterar os registros.
        </p>
      ) : null}
      {deleteState.status === "error" || deleteState.status === "needs_review" ? (
        <p role="alert" className="text-sm text-red-400">
          {deleteState.message}
        </p>
      ) : null}
      {deleteState.status === "deleted" ? (
        <p role="status" className="text-sm text-emerald-400">
          {deleteState.message}
        </p>
      ) : null}

      {history.length === 0 ? (
        <div className="flex min-h-48 items-center justify-center rounded-lg border border-dashed border-zinc-800 px-6 text-sm text-zinc-500">
          Nenhum registro ainda.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-800">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <caption className="sr-only">Histórico da carteira, do mais recente ao mais antigo</caption>
            <thead className="text-zinc-400">
              <tr>
                <th className="px-4 py-3 font-medium">Data</th>
                <th className="px-4 py-3 font-medium">Patrimônio</th>
                <th className="px-4 py-3 font-medium">Aportes</th>
                <th className="px-4 py-3 font-medium">Retiradas</th>
                <th className="px-4 py-3 font-medium">Ganho</th>
                <th className="px-4 py-3 font-medium">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.id} className="border-t border-zinc-800">
                  <td className="px-4 py-3">{formatSnapshotDate(row.date)}</td>
                  <td className="px-4 py-3">{currency.format(row.amount)}</td>
                  <td className="px-4 py-3">{currency.format(row.contribution)}</td>
                  <td className="px-4 py-3">{currency.format(row.withdrawal)}</td>
                  <td
                    className={`px-4 py-3 ${row.gain !== null && row.gain > 0 ? "text-emerald-400" : ""}`}
                    title={row.gain === null ? "Sem registro anterior" : undefined}
                  >
                    {row.gain === null ? "—" : currency.format(row.gain)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className="mr-3 text-zinc-200 underline-offset-4 hover:underline"
                      onClick={() => setSession({ mode: "edit", id: row.id })}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="text-zinc-200 underline-offset-4 hover:underline"
                      onClick={() => {
                        setDeleteTarget(row);
                        dialogRef.current?.showModal();
                      }}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-zinc-800 px-4 py-3 text-sm text-zinc-500">
            O ganho é o patrimônio atual menos o anterior, menos os aportes, mais as retiradas. Não é uma rentabilidade percentual.
          </p>
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="w-full max-w-md rounded-lg border border-zinc-800 bg-zinc-950 p-6 text-zinc-50 backdrop:bg-black/70"
        onClose={() => setDeleteTarget(null)}
      >
        {deleteTarget ? (
          <DeleteDialog
            target={deleteTarget}
            rows={rows}
            action={deleteAction}
            pending={deletePending}
            onCancel={() => dialogRef.current?.close()}
          />
        ) : null}
      </dialog>
    </div>
  );
}

function SnapshotForm({
  editing,
  rows,
  action,
  pending,
  loadError,
  saveState,
  onCancel,
  onEdit,
}: {
  editing: Snapshot | null;
  rows: Snapshot[];
  action: (formData: FormData) => void;
  pending: boolean;
  loadError: boolean;
  saveState: SnapshotFormState;
  onCancel: () => void;
  onEdit: (snapshot: Snapshot) => void;
}) {
  const today = useLocalToday();
  const [dateOverride, setDateOverride] = useState<string | null>(editing?.date ?? null);
  const [amount, setAmount] = useState(editing ? editing.amount.toFixed(2) : "");
  const [contribution, setContribution] = useState(
    editing ? editing.contribution.toFixed(2) : "0.00",
  );
  const [withdrawal, setWithdrawal] = useState(
    editing ? editing.withdrawal.toFixed(2) : "0.00",
  );
  const [reviewChecked, setReviewChecked] = useState(false);
  const dateValue = dateOverride ?? today;
  const parsed =
    dateValue && today
      ? validateSnapshotFields(
          { date: dateValue, amount, contribution, withdrawal },
          today,
        )
      : null;
  const duplicate =
    parsed?.ok ? findDuplicate(rows, parsed.value.date, editing?.id) : null;
  const affected =
    parsed?.ok && !duplicate
      ? editing
        ? editing.date === parsed.value.date
          ? []
          : snapshotsNeedingReview(rows, {
              kind: "move",
              id: editing.id,
              date: parsed.value.date,
            })
          : snapshotsNeedingReview(rows, { kind: "insert", date: parsed.value.date })
      : [];
  const blocked =
    pending ||
    loadError ||
    Boolean(duplicate) ||
    (parsed !== null && !parsed.ok && parsed.error === "future_date") ||
    (affected.length > 0 && !reviewChecked);

  return (
    <form action={loadError ? undefined : action} className="rounded-lg border border-zinc-800 px-6 py-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-medium text-zinc-200">
          {editing ? "Editar registro" : "Novo registro"}
        </h2>
        {editing ? (
          <button type="button" className="text-sm text-zinc-400 underline-offset-4 hover:underline" onClick={onCancel}>
            Cancelar
          </button>
        ) : null}
      </div>
      {editing ? <input type="hidden" name="id" value={editing.id} /> : null}
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <Field label="Data de referência" htmlFor="date">
          <input
            id="date"
            name="date"
            type="date"
            required
            value={dateValue}
            disabled={pending}
            onChange={(event) => {
              setDateOverride(event.target.value);
              setReviewChecked(false);
            }}
            className={fieldClass}
          />
        </Field>
        <Field label="Patrimônio total" htmlFor="amount">
          <input
            id="amount"
            name="amount"
            type="text"
            inputMode="decimal"
            required
            value={amount}
            disabled={pending}
            onChange={(event) => setAmount(event.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field label="Aportes desde o registro anterior" htmlFor="contribution">
          <input
            id="contribution"
            name="contribution"
            type="text"
            inputMode="decimal"
            required
            value={contribution}
            disabled={pending}
            onChange={(event) => setContribution(event.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field label="Retiradas desde o registro anterior" htmlFor="withdrawal">
          <input
            id="withdrawal"
            name="withdrawal"
            type="text"
            inputMode="decimal"
            required
            value={withdrawal}
            disabled={pending}
            onChange={(event) => setWithdrawal(event.target.value)}
            className={fieldClass}
          />
        </Field>
      </div>
      <p className="mt-4 text-sm leading-6 text-zinc-500">
        Aportes e retiradas cobrem o intervalo desde o registro anterior. O primeiro registro é a base e não tem ganho.
      </p>
      {parsed && !parsed.ok && fieldErrorIsVisible(parsed.error, { dateOverride, amount, contribution, withdrawal }) ? (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {snapshotMessages[parsed.error]}
        </p>
      ) : null}
      {duplicate ? (
        <div className="mt-4 flex flex-col items-start gap-3">
          <p role="alert" className="text-sm text-red-400">
            {snapshotMessages.duplicate_date}
          </p>
          <button
            type="button"
            className="text-sm text-zinc-100 underline-offset-4 hover:underline"
            onClick={() => onEdit(duplicate)}
          >
            Editar registro existente
          </button>
        </div>
      ) : null}
      {affected.length > 0 ? (
        <label className="mt-4 flex items-start gap-3 text-sm leading-6 text-zinc-300">
          <input
            type="checkbox"
            name="acknowledgeReview"
            value="yes"
            checked={reviewChecked}
            onChange={(event) => setReviewChecked(event.target.checked)}
            className="mt-1"
          />
          <span>
            {snapshotMessages.needs_review}{" "}
            {affected.map((snapshot) => formatSnapshotDate(snapshot.date)).join(", ")}.
          </span>
        </label>
      ) : null}
      {saveState.status === "error" && !duplicate ? (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {saveState.message}
        </p>
      ) : null}
      {saveState.status === "needs_review" ? (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {saveState.message}
        </p>
      ) : null}
      {saveState.status === "saved" ? (
        <p role="status" className="mt-4 text-sm text-emerald-400">
          {saveState.message}
        </p>
      ) : null}
      {saveState.status === "error" && saveState.duplicateId ? (
        <button
          type="button"
          className="mt-3 text-sm text-zinc-100 underline-offset-4 hover:underline"
          onClick={() => {
            const existing = rows.find((row) => row.id === saveState.duplicateId);
            if (existing) onEdit(existing);
          }}
        >
          Editar registro existente
        </button>
      ) : null}
      <button
        type="submit"
        disabled={blocked}
        className="mt-6 h-11 rounded-md bg-zinc-50 px-4 text-sm font-medium text-zinc-950 disabled:opacity-60"
      >
        {savePendingLabel(pending, Boolean(editing))}
      </button>
    </form>
  );
}

function DeleteDialog({
  target,
  rows,
  action,
  pending,
  onCancel,
}: {
  target: Snapshot;
  rows: Snapshot[];
  action: (formData: FormData) => void;
  pending: boolean;
  onCancel: () => void;
}) {
  const affected = snapshotsNeedingReview(rows, { kind: "delete", id: target.id });

  return (
    <form action={action}>
      <h2 className="text-base font-medium">Excluir o registro de {formatSnapshotDate(target.date)}?</h2>
      <input type="hidden" name="id" value={target.id} />
      {affected.length > 0 ? (
        <>
          <input type="hidden" name="acknowledgeReview" value="yes" />
          <p className="mt-3 text-sm leading-6 text-zinc-400">
            Os aportes e retiradas de{" "}
            {affected.map((snapshot) => formatSnapshotDate(snapshot.date)).join(", ")} passam a
            valer para outro intervalo. Esses valores não serão alterados. Revise esses registros
            depois de excluir.
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          O registro sai do histórico. Os demais aportes e retiradas permanecem como estão.
        </p>
      )}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" className="h-11 px-4 text-sm text-zinc-300" onClick={onCancel}>
          Cancelar
        </button>
        <button
          type="submit"
          disabled={pending}
          className="h-11 rounded-md bg-zinc-50 px-4 text-sm font-medium text-zinc-950 disabled:opacity-60"
        >
          {pending ? "Excluindo…" : "Excluir"}
        </button>
      </div>
    </form>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  emphasize = false,
}: {
  label: string;
  value: number | null;
  hint?: string;
  emphasize?: boolean;
}) {
  return (
    <section className="rounded-lg border border-zinc-800 px-6 py-6">
      <h2 className="text-sm font-medium text-zinc-400">{label}</h2>
      <p
        className={`mt-8 text-3xl font-semibold tracking-tight ${
          emphasize ? "text-emerald-400" : "text-zinc-100"
        }`}
      >
        {value === null ? "—" : currency.format(value)}
      </p>
      {hint ? <p className="mt-3 text-sm text-zinc-500">{hint}</p> : null}
    </section>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm font-medium" htmlFor={htmlFor}>
      {label}
      {children}
    </label>
  );
}

function fieldErrorIsVisible(
  error: SnapshotInputError,
  fields: { dateOverride: string | null; amount: string; contribution: string; withdrawal: string },
) {
  if (error === "invalid_date" || error === "future_date") return fields.dateOverride !== null;
  if (error === "invalid_amount") return fields.amount !== "";
  if (error === "invalid_contribution") return fields.contribution !== "0.00";
  if (error === "invalid_withdrawal") return fields.withdrawal !== "0.00";
  return false;
}

function savePendingLabel(pending: boolean, editing: boolean) {
  if (pending) return "Salvando…";
  return editing ? "Salvar alterações" : "Salvar";
}

function useLocalToday() {
  return useSyncExternalStore(subscribeToNothing, localToday, () => "");
}

function subscribeToNothing() {
  return () => {};
}

function localToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
