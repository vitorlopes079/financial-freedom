import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { validateGoalInput, type GoalInput } from "@/lib/finance/goal";

export type FinancialGoal = GoalInput;

export type GoalLoadResult =
  | { ok: true; goal: FinancialGoal | null }
  | { ok: false };

export async function getFinancialGoal(): Promise<GoalLoadResult> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("financial_goals")
    .select("base_date, monthly_income")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return { ok: false };
  if (!data) return { ok: true, goal: null };

  const row = data as { base_date: unknown; monthly_income: unknown };
  const baseDate = typeof row.base_date === "string" ? row.base_date : "";
  const monthlyIncome =
    typeof row.monthly_income === "number"
      ? String(row.monthly_income)
      : typeof row.monthly_income === "string"
        ? row.monthly_income
        : "";
  const parsed = validateGoalInput(baseDate, monthlyIncome);
  if (!parsed.ok) return { ok: false };

  return { ok: true, goal: parsed.value };
}

export async function saveFinancialGoal(
  input: GoalInput,
): Promise<{ ok: true } | { ok: false }> {
  const user = await getAuthenticatedUser();
  if (!user) return { ok: false };

  const supabase = await createClient();
  const { error } = await supabase.from("financial_goals").upsert(
    {
      user_id: user.id,
      base_date: input.baseDate,
      monthly_income: input.monthlyIncome,
    },
    { onConflict: "user_id" },
  );

  return error ? { ok: false } : { ok: true };
}
