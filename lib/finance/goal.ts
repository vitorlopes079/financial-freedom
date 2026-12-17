import {
  adjustedMonthlyIncome,
  inflationFactor,
  isValidCivilDate,
  monthlyRate,
  requiredCapital,
  spendableMonthlyRate,
} from "./calculations";
import {
  ANNUAL_INFLATION_RATE,
  ANNUAL_RETURN_RATE,
  DEFAULT_HORIZON_YEARS,
} from "./constants";

const MONEY_PATTERN = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;
const MAX_MONTHLY_INCOME = 9_999_999_999_999.99;

export type GoalInputError = "invalid_date" | "invalid_income";

export type GoalInput = {
  baseDate: string;
  monthlyIncome: number;
};

export type GoalProjection = {
  capitalAtBase: number;
  adjustedIncome: number;
  capitalAtHorizon: number;
};

export function validateGoalInput(
  baseDate: string,
  monthlyIncome: string,
): { ok: true; value: GoalInput } | { ok: false; error: GoalInputError } {
  const date = baseDate.trim();
  const incomeText = monthlyIncome.trim();

  if (!isValidCivilDate(date)) {
    return { ok: false, error: "invalid_date" };
  }

  if (!MONEY_PATTERN.test(incomeText)) {
    return { ok: false, error: "invalid_income" };
  }

  const income = Number(incomeText);
  if (!Number.isFinite(income) || income <= 0 || income > MAX_MONTHLY_INCOME) {
    return { ok: false, error: "invalid_income" };
  }

  return { ok: true, value: { baseDate: date, monthlyIncome: income } };
}

/** Projects the fixed 15-year plan from a valid base monthly income. */
export function projectGoal(monthlyIncome: number): GoalProjection {
  const spendable = spendableMonthlyRate(
    monthlyRate(ANNUAL_RETURN_RATE),
    monthlyRate(ANNUAL_INFLATION_RATE),
  );
  const factor = inflationFactor(ANNUAL_INFLATION_RATE, DEFAULT_HORIZON_YEARS);
  const adjustedIncome = adjustedMonthlyIncome(monthlyIncome, factor);

  return {
    capitalAtBase: requiredCapital(monthlyIncome, spendable),
    adjustedIncome,
    capitalAtHorizon: requiredCapital(adjustedIncome, spendable),
  };
}
