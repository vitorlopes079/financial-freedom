/** Fixed net nominal annual return used for planning. Taxes and fees are out of scope. */
export const ANNUAL_RETURN_RATE = 0.1;

/** Projected effective annual inflation. */
export const ANNUAL_INFLATION_RATE = 0.045;

/** Desired monthly income in base-date purchasing power, in BRL. */
export const DEFAULT_MONTHLY_INCOME = 10_000;

/** Default planning span after the base date, in years. The base date itself is not fixed. */
export const DEFAULT_HORIZON_YEARS = 15;

export const MONTHS_PER_YEAR = 12;

export const CURRENCY = "BRL" as const;
