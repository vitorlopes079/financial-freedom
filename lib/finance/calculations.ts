import { MONTHS_PER_YEAR } from "./constants";

export type FinanceErrorCode =
  | "invalid_date"
  | "negative_input"
  | "non_finite"
  | "spendable_rate_not_positive"
  | "required_capital_not_positive";

export class FinanceError extends Error {
  readonly code: FinanceErrorCode;

  constructor(code: FinanceErrorCode, message: string) {
    super(message);
    this.name = "FinanceError";
    this.code = code;
  }
}

type CivilDate = {
  year: number;
  month: number;
  day: number;
};

/**
 * Effective monthly rate from an effective annual rate.
 * Uses compound conversion, not annualRate / 12.
 */
export function monthlyRate(annualRate: number): number {
  assertNonNegative(annualRate, "annual rate");
  return (1 + annualRate) ** (1 / MONTHS_PER_YEAR) - 1;
}

/** Effective annual real return: (1 + return) / (1 + inflation) - 1. */
export function annualRealReturn(
  annualReturn: number,
  annualInflation: number,
): number {
  assertNonNegative(annualReturn, "annual return");
  assertNonNegative(annualInflation, "annual inflation");
  return (1 + annualReturn) / (1 + annualInflation) - 1;
}

/**
 * Years from `baseDate` to `selectedDate`, including a fractional year.
 *
 * Day-count convention: anniversary Actual/Actual, date-only.
 * Whole years advance by calendar anniversary. The fraction is the actual
 * number of days since the last anniversary divided by the actual number of
 * days until the next one. When the base day does not exist in that year
 * (29 February), the anniversary is the last valid day of the month.
 * Inputs are `YYYY-MM-DD` civil dates, so timezones and daylight saving
 * never apply. A selected date before the base date is negative, and
 * elapsedYears(a, b) is the negation of elapsedYears(b, a).
 */
export function elapsedYears(baseDate: string, selectedDate: string): number {
  const base = parseCivilDate(baseDate);
  const selected = parseCivilDate(selectedDate);
  const order = compareCivilDates(selected, base);
  if (order === 0) return 0;
  if (order < 0) return -elapsedYearsForward(selected, base);
  return elapsedYearsForward(base, selected);
}

/** (1 + annualInflation) ^ elapsedYears. `elapsedYears` may be negative. */
export function inflationFactor(
  annualInflation: number,
  years: number,
): number {
  assertNonNegative(annualInflation, "annual inflation");
  assertFinite(years, "elapsed years");
  return (1 + annualInflation) ** years;
}

/** Desired monthly income expressed in the selected date's prices. */
export function adjustedMonthlyIncome(
  baseMonthlyIncome: number,
  factor: number,
): number {
  assertNonNegative(baseMonthlyIncome, "monthly income");
  assertPositiveFinite(factor, "inflation factor");
  return baseMonthlyIncome * factor;
}

/**
 * Monthly return left for spending after reinvesting enough to offset inflation.
 * A non-positive result means purchasing power cannot be preserved.
 */
export function spendableMonthlyRate(
  monthlyReturnRate: number,
  monthlyInflationRate: number,
): number {
  assertNonNegative(monthlyReturnRate, "monthly return");
  assertNonNegative(monthlyInflationRate, "monthly inflation");
  return monthlyReturnRate - monthlyInflationRate;
}

/**
 * Invested capital required to fund `adjustedIncome` each month while
 * preserving purchasing power. Refuses a non-positive spendable rate
 * instead of returning a negative or infinite capital figure.
 */
export function requiredCapital(
  adjustedIncome: number,
  spendableRate: number,
): number {
  assertNonNegative(adjustedIncome, "adjusted monthly income");
  assertFinite(spendableRate, "spendable monthly rate");
  if (spendableRate <= 0) {
    throw new FinanceError(
      "spendable_rate_not_positive",
      "Return does not exceed inflation, so required capital is undefined.",
    );
  }
  return adjustedIncome / spendableRate;
}

/**
 * Monthly income a portfolio can pay after reserving the inflation top-up.
 * Refuses a non-positive spendable rate.
 */
export function supportedMonthlyIncome(
  portfolioValue: number,
  spendableRate: number,
): number {
  assertNonNegative(portfolioValue, "portfolio value");
  assertFinite(spendableRate, "spendable monthly rate");
  if (spendableRate <= 0) {
    throw new FinanceError(
      "spendable_rate_not_positive",
      "Return does not exceed inflation, so supported income is undefined.",
    );
  }
  return portfolioValue * spendableRate;
}

/** Nominal amount at the selected date, restated in base-date purchasing power. */
export function toBasePurchasingPower(amount: number, factor: number): number {
  assertNonNegative(amount, "amount");
  assertPositiveFinite(factor, "inflation factor");
  return amount / factor;
}

/**
 * portfolioValue / requiredCapital * 100.
 * Not capped at 100. Required capital must be positive.
 */
export function independenceProgress(
  portfolioValue: number,
  capitalRequired: number,
): number {
  assertNonNegative(portfolioValue, "portfolio value");
  assertFinite(capitalRequired, "required capital");
  if (capitalRequired <= 0) {
    throw new FinanceError(
      "required_capital_not_positive",
      "Required capital must be positive to measure progress.",
    );
  }
  return (portfolioValue / capitalRequired) * 100;
}

/**
 * Capital still needed. Negative when the portfolio already exceeds the requirement.
 */
export function remainingCapital(
  capitalRequired: number,
  portfolioValue: number,
): number {
  assertNonNegative(capitalRequired, "required capital");
  assertNonNegative(portfolioValue, "portfolio value");
  return capitalRequired - portfolioValue;
}

/**
 * Gain attributable to investment over the interval between two snapshots.
 * Contributions and withdrawals must belong to that same interval.
 * current - previous - contributions + withdrawals.
 */
export function investmentGain(
  currentPortfolio: number,
  previousPortfolio: number,
  contributions: number,
  withdrawals: number,
): number {
  assertNonNegative(currentPortfolio, "current portfolio");
  assertNonNegative(previousPortfolio, "previous portfolio");
  assertNonNegative(contributions, "contributions");
  assertNonNegative(withdrawals, "withdrawals");
  return currentPortfolio - previousPortfolio - contributions + withdrawals;
}

function elapsedYearsForward(base: CivilDate, selected: CivilDate): number {
  let wholeYears = selected.year - base.year;
  let anniversary = civilAnniversary(base, wholeYears);
  if (compareCivilDates(selected, anniversary) < 0) {
    wholeYears -= 1;
    anniversary = civilAnniversary(base, wholeYears);
  }

  if (compareCivilDates(selected, anniversary) === 0) return wholeYears;

  const nextAnniversary = civilAnniversary(base, wholeYears + 1);
  const yearLength = dayNumber(nextAnniversary) - dayNumber(anniversary);
  const daysElapsed = dayNumber(selected) - dayNumber(anniversary);
  return wholeYears + daysElapsed / yearLength;
}

function civilAnniversary(base: CivilDate, yearOffset: number): CivilDate {
  const year = base.year + yearOffset;
  return {
    year,
    month: base.month,
    day: Math.min(base.day, daysInMonth(year, base.month)),
  };
}

function parseCivilDate(value: string): CivilDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new FinanceError("invalid_date", "Date must be YYYY-MM-DD.");
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    throw new FinanceError("invalid_date", "Date is not a real calendar day.");
  }

  return { year, month, day };
}

export function isValidCivilDate(value: string): boolean {
  try {
    parseCivilDate(value);
    return true;
  } catch {
    return false;
  }
}

function compareCivilDates(left: CivilDate, right: CivilDate): number {
  if (left.year !== right.year) return left.year - right.year;
  if (left.month !== right.month) return left.month - right.month;
  return left.day - right.day;
}

function daysInMonth(year: number, month: number): number {
  const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month === 2 && isLeapYear(year)) return 29;
  return lengths[month - 1] ?? 0;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/** Days since 1970-01-01, Gregorian, with no timezone. */
function dayNumber(date: CivilDate): number {
  let year = date.year;
  const month = date.month;
  if (month <= 2) year -= 1;

  const era = Math.floor(year / 400);
  const yearOfEra = year - era * 400;
  const dayOfYear =
    Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + date.day - 1;
  const dayOfEra =
    yearOfEra * 365 +
    Math.floor(yearOfEra / 4) -
    Math.floor(yearOfEra / 100) +
    dayOfYear;
  return era * 146097 + dayOfEra - 719468;
}

function assertNonNegative(value: number, label: string) {
  assertFinite(value, label);
  if (value < 0) {
    throw new FinanceError("negative_input", `${label} cannot be negative.`);
  }
}

function assertPositiveFinite(value: number, label: string) {
  assertFinite(value, label);
  if (value <= 0) {
    throw new FinanceError("negative_input", `${label} must be positive.`);
  }
}

function assertFinite(value: number, label: string) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new FinanceError("non_finite", `${label} must be a finite number.`);
  }
}
