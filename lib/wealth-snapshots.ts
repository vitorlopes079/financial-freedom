import { isValidCivilDate } from "@/lib/finance/calculations";
import type { Snapshot, SnapshotCommand } from "@/lib/finance/snapshots";
import { getAuthenticatedUser } from "@/lib/auth";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

type WealthInsert = Database["public"]["Tables"]["wealth_snapshots"]["Insert"];

export async function listWealthSnapshots(): Promise<
  { ok: true; snapshots: Snapshot[] } | { ok: false }
> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wealth_snapshots")
    .select("id, date, amount, contribution, withdrawal")
    .eq("user_id", user.id)
    .order("date", { ascending: true });

  if (error || !data) return { ok: false };

  const snapshots: Snapshot[] = [];
  for (const row of data) {
    const parsed = parseRow(row);
    if (!parsed) return { ok: false };
    snapshots.push(parsed);
  }
  return { ok: true, snapshots };
}

export async function writeWealthSnapshot(
  command: Extract<SnapshotCommand, { type: "save" }>,
): Promise<{ ok: true } | { ok: false; duplicate: boolean }> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false, duplicate: false };

  const supabase = await createClient();
  const values = {
    date: command.date,
    amount: command.amount,
    contribution: command.contribution,
    withdrawal: command.withdrawal,
  };

  if (command.id) {
    const { data, error } = await supabase
      .from("wealth_snapshots")
      .update(values)
      .eq("id", command.id)
      .eq("user_id", user.id)
      .select("id");
    if (error?.code === "23505") return { ok: false, duplicate: true };
    if (error || !data?.length) return { ok: false, duplicate: false };
    return { ok: true };
  }

  const inserted = {
    user_id: user.id,
    ...values,
  } satisfies WealthInsert;
  const { error } = await supabase.from("wealth_snapshots").insert(inserted);
  if (error?.code === "23505") return { ok: false, duplicate: true };
  if (error) return { ok: false, duplicate: false };
  return { ok: true };
}

export async function removeWealthSnapshot(
  id: string,
): Promise<{ ok: true } | { ok: false }> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wealth_snapshots")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
    .select("id");

  if (error || !data?.length) return { ok: false };
  return { ok: true };
}

function parseRow(row: {
  id: unknown;
  date: unknown;
  amount: unknown;
  contribution: unknown;
  withdrawal: unknown;
}): Snapshot | null {
  if (typeof row.id !== "string" || typeof row.date !== "string") return null;
  const date = row.date.slice(0, 10);
  const amount = moneyFromDatabase(row.amount);
  const contribution = moneyFromDatabase(row.contribution);
  const withdrawal = moneyFromDatabase(row.withdrawal);
  if (!isValidCivilDate(date) || amount === null || contribution === null || withdrawal === null) {
    return null;
  }
  return { id: row.id, date, amount, contribution, withdrawal };
}

function moneyFromDatabase(value: unknown): number | null {
  const amount = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(amount) || amount < 0) return null;
  return amount;
}
