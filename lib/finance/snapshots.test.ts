import { describe, expect, it } from "vitest";
import {
  civilToday,
  commandFromSaveForm,
  evaluateSnapshotCommand,
  historyDescending,
  summarize,
  validateSnapshotFields,
  withHistory,
  type Snapshot,
} from "./snapshots";

const today = "2026-12-17";

function snapshot(
  id: string,
  date: string,
  amount: number,
  contribution = 0,
  withdrawal = 0,
): Snapshot {
  return { id, date, amount, contribution, withdrawal };
}

function saveForm(fields: Record<string, string>) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  return form;
}

describe("snapshot validation", () => {
  it("accepts zero balances and comma decimals", () => {
    const parsed = validateSnapshotFields(
      { date: today, amount: "0", contribution: "10,50", withdrawal: "0.00" },
      today,
    );

    expect(parsed).toEqual({
      ok: true,
      value: { date: today, amount: 0, contribution: 10.5, withdrawal: 0 },
    });
  });

  it("rejects future dates, invalid dates, and invalid money", () => {
    expect(
      validateSnapshotFields(
        { date: "2026-12-18", amount: "1", contribution: "0", withdrawal: "0" },
        today,
      ),
    ).toMatchObject({ ok: false, error: "future_date" });
    expect(
      commandFromSaveForm(
        saveForm({
          date: "2026-02-29",
          amount: "1",
          contribution: "0",
          withdrawal: "0",
        }),
        today,
      ),
    ).toMatchObject({ ok: false, error: "invalid_date" });
    expect(
      validateSnapshotFields(
        { date: today, amount: "-1", contribution: "0", withdrawal: "0" },
        today,
      ),
    ).toMatchObject({ ok: false, error: "invalid_amount" });
    expect(
      validateSnapshotFields(
        { date: today, amount: "1.001", contribution: "0", withdrawal: "0" },
        today,
      ),
    ).toMatchObject({ ok: false, error: "invalid_amount" });
  });
});

describe("portfolio history", () => {
  const baseline = snapshot("a", "2026-01-01", 1000, 50, 10);
  const second = snapshot("b", "2026-02-01", 1500, 400, 0);
  const third = snapshot("c", "2026-03-01", 1300, 0, 100);

  it("keeps chronological order and leaves the first gain unavailable", () => {
    const history = withHistory([third, baseline, second]);

    expect(history.map((row) => row.id)).toEqual(["a", "b", "c"]);
    expect(history[0].gain).toBeNull();
    expect(history[1].gain).toBe(100);
    expect(history[2].gain).toBe(-100);
  });

  it("uses the previous chronological snapshot when displayed newest first", () => {
    const rows = historyDescending([second, baseline]);

    expect(rows.map((row) => row.id)).toEqual(["b", "a"]);
    expect(rows[0].gain).toBe(100);
    expect(rows[1].gain).toBeNull();
  });

  it("summarizes empty, single, and accumulated history", () => {
    expect(summarize([])).toEqual({
      latest: null,
      initial: null,
      contributions: null,
      withdrawals: null,
      gain: null,
    });
    expect(summarize([baseline])).toEqual({
      latest: 1000,
      initial: 1000,
      contributions: 0,
      withdrawals: 0,
      gain: null,
    });
    expect(summarize([baseline, second, third])).toEqual({
      latest: 1300,
      initial: 1000,
      contributions: 400,
      withdrawals: 100,
      gain: 0,
    });
  });

  it("rejects a duplicate date instead of overwriting", () => {
    const result = evaluateSnapshotCommand([baseline], {
      type: "save",
      date: baseline.date,
      amount: 1,
      contribution: 0,
      withdrawal: 0,
      acknowledgeReview: true,
    });

    expect(result).toEqual({
      ok: false,
      error: "duplicate_date",
      duplicateId: "a",
    });
  });

  it("edits and deletes without redistributing stored cash flows", () => {
    const edited = evaluateSnapshotCommand([baseline, second], {
      type: "save",
      id: "b",
      date: second.date,
      amount: 1600,
      contribution: second.contribution,
      withdrawal: 0,
      acknowledgeReview: false,
    });
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.snapshots.find((row) => row.id === "b")?.contribution).toBe(400);
    expect(withHistory(edited.snapshots)[1].gain).toBe(200);

    const denied = evaluateSnapshotCommand([baseline, second, third], {
      type: "delete",
      id: "b",
      acknowledgeReview: false,
    });
    expect(denied).toEqual({
      ok: false,
      error: "needs_review",
      affectedDates: ["2026-03-01"],
    });

    const removed = evaluateSnapshotCommand([baseline, second, third], {
      type: "delete",
      id: "b",
      acknowledgeReview: true,
    });
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    expect(removed.snapshots.find((row) => row.id === "c")?.contribution).toBe(0);
    expect(removed.snapshots.find((row) => row.id === "c")?.withdrawal).toBe(100);
    expect(withHistory(removed.snapshots).map((row) => row.gain)).toEqual([
      null,
      400,
    ]);
  });

  it("asks for review only when a date change switches neighbors", () => {
    const rows = [
      snapshot("a", "2026-01-01", 1),
      snapshot("b", "2026-06-01", 2, 5),
      snapshot("c", "2026-12-01", 3, 7),
    ];
    const kept = evaluateSnapshotCommand(rows, {
      type: "save",
      id: "b",
      date: "2026-03-01",
      amount: 2,
      contribution: 5,
      withdrawal: 0,
      acknowledgeReview: false,
    });
    const moved = evaluateSnapshotCommand(rows, {
      type: "save",
      id: "b",
      date: "2026-12-15",
      amount: 2,
      contribution: 5,
      withdrawal: 0,
      acknowledgeReview: false,
    });

    expect(kept.ok).toBe(true);
    expect(moved).toMatchObject({
      ok: false,
      error: "needs_review",
      affectedDates: ["2026-06-01", "2026-12-01"],
    });
  });

  it("requires review when an insert changes the next interval", () => {
    const denied = evaluateSnapshotCommand(
      [baseline, second],
      {
        type: "save",
        date: "2026-01-15",
        amount: 1100,
        contribution: 50,
        withdrawal: 0,
        acknowledgeReview: false,
      },
      () => "n",
    );
    expect(denied).toEqual({
      ok: false,
      error: "needs_review",
      affectedDates: ["2026-02-01"],
    });

    const inserted = evaluateSnapshotCommand(
      [baseline, second],
      {
        type: "save",
        date: "2026-01-15",
        amount: 1100,
        contribution: 50,
        withdrawal: 0,
        acknowledgeReview: true,
      },
      () => "n",
    );
    expect(inserted.ok).toBe(true);
    if (!inserted.ok) return;
    expect(inserted.snapshots.find((row) => row.id === "b")?.contribution).toBe(400);
    expect(withHistory(inserted.snapshots).find((row) => row.id === "b")?.gain).toBe(
      1500 - 1100 - 400,
    );
  });

  it("allows a new latest snapshot without reviewing older cash flows", () => {
    const inserted = evaluateSnapshotCommand([baseline], {
      type: "save",
      date: "2026-02-01",
      amount: 0,
      contribution: 0,
      withdrawal: 0,
      acknowledgeReview: false,
    }, () => "b");

    expect(inserted.ok).toBe(true);
    if (!inserted.ok) return;
    expect(withHistory(inserted.snapshots)[1].gain).toBe(-1000);
  });
});

describe("Brazil calendar date", () => {
  it("uses the São Paulo calendar day", () => {
    expect(civilToday("America/Sao_Paulo", new Date("2026-12-17T02:00:00Z"))).toBe(
      "2026-12-16",
    );
  });
});
