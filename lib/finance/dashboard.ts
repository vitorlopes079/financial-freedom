import {
  adjustedMonthlyIncome,
  elapsedYears,
  independenceProgress,
  inflationFactor,
  monthlyRate,
  remainingCapital,
  requiredCapital,
  spendableMonthlyRate,
  supportedMonthlyIncome,
  toBasePurchasingPower,
} from "./calculations";
import { ANNUAL_INFLATION_RATE, ANNUAL_RETURN_RATE } from "./constants";
import { addMonths } from "./dates";

export type DashboardGoal = {
  baseDate: string;
  monthlyIncome: number;
};

export type DatedAmount = {
  date: string;
  amount: number;
};

export type PlanAtDate = {
  factor: number;
  spendableRate: number;
  desiredIncome: number;
  requiredCapital: number;
};

export type RecordedPortfolio = {
  amount: number;
  snapshotDate: string;
  supportedIncome: number;
  progress: number;
  remaining: number;
  supportedIncomeAtBase: number;
};

export type DashboardSnapshot = PlanAtDate & {
  future: boolean;
  portfolio: RecordedPortfolio | null;
};

export type ChartPoint = {
  date: string;
  requiredCapital: number;
  /** Null when no snapshot was recorded on this exact date. */
  actual: number | null;
};

/**
 * Closed civil window ending on the selected date, not on the month's last day.
 *
 * The start is twelve months before the selected date. The day of month follows
 * the selected date and clamps when the target month is shorter, so
 * 2024-02-29 starts on 2023-02-28 and 2026-03-31 starts on 2025-03-31.
 * Required capital is sampled on that same day in each month of the window,
 * which makes the last sample the selected date itself.
 */
export function chartWindow(selectedDate: string): { start: string; end: string } {
  return { start: addMonths(selectedDate, -12), end: selectedDate };
}

export function planOnDate(goal: DashboardGoal, selectedDate: string): PlanAtDate {
  const factor = inflationFactor(
    ANNUAL_INFLATION_RATE,
    elapsedYears(goal.baseDate, selectedDate),
  );
  const desiredIncome = adjustedMonthlyIncome(goal.monthlyIncome, factor);
  const spendableRate = spendableMonthlyRate(
    monthlyRate(ANNUAL_RETURN_RATE),
    monthlyRate(ANNUAL_INFLATION_RATE),
  );
  return {
    factor,
    spendableRate,
    desiredIncome,
    requiredCapital: requiredCapital(desiredIncome, spendableRate),
  };
}

/** Latest observation on or before `selectedDate`. Later rows are ignored. */
export function latestOnOrBefore<T extends { date: string }>(
  rows: readonly T[],
  selectedDate: string,
): T | null {
  let best: T | null = null;
  for (const row of rows) {
    if (row.date > selectedDate) continue;
    if (!best || row.date >= best.date) best = row;
  }
  return best;
}

export function dashboardOnDate(
  goal: DashboardGoal,
  rows: readonly DatedAmount[],
  selectedDate: string,
  today: string,
): DashboardSnapshot {
  const plan = planOnDate(goal, selectedDate);
  const latest = latestOnOrBefore(rows, selectedDate);
  if (!latest) {
    return { ...plan, future: selectedDate > today, portfolio: null };
  }

  const supportedIncome = supportedMonthlyIncome(latest.amount, plan.spendableRate);
  return {
    ...plan,
    future: selectedDate > today,
    portfolio: {
      amount: latest.amount,
      snapshotDate: latest.date,
      supportedIncome,
      progress: independenceProgress(latest.amount, plan.requiredCapital),
      remaining: remainingCapital(plan.requiredCapital, latest.amount),
      supportedIncomeAtBase: toBasePurchasingPower(supportedIncome, plan.factor),
    },
  };
}

/**
 * Shared date axis for the rolling window.
 * Required capital is calculated at every point. Actual portfolio is present
 * only on dates that have a recorded snapshot, including several in one month.
 * Missing observations stay null. Nothing is filled with zero or projected forward.
 */
export function chartSeries(
  goal: DashboardGoal,
  rows: readonly DatedAmount[],
  selectedDate: string,
): { start: string; end: string; points: ChartPoint[] } {
  const { start, end } = chartWindow(selectedDate);
  const dates = new Set<string>();
  for (let offset = 12; offset >= 0; offset -= 1) {
    dates.add(addMonths(selectedDate, -offset));
  }
  for (const row of rows) {
    if (row.date >= start && row.date <= end) dates.add(row.date);
  }

  const points = [...dates].sort().map((date) => ({
    date,
    requiredCapital: planOnDate(goal, date).requiredCapital,
    actual: amountOnDate(rows, date),
  }));

  return { start, end, points };
}

function amountOnDate(rows: readonly DatedAmount[], date: string): number | null {
  let amount: number | null = null;
  for (const row of rows) {
    if (row.date === date) amount = row.amount;
  }
  return amount;
}
