import { describe, expect, it } from "vitest";
import {
  ANNUAL_INFLATION_RATE,
  ANNUAL_RETURN_RATE,
  DEFAULT_HORIZON_YEARS,
  DEFAULT_MONTHLY_INCOME,
  MONTHS_PER_YEAR,
} from "./constants";
import {
  adjustedMonthlyIncome,
  annualRealReturn,
  elapsedYears,
  FinanceError,
  independenceProgress,
  inflationFactor,
  investmentGain,
  monthlyRate,
  remainingCapital,
  requiredCapital,
  spendableMonthlyRate,
  supportedMonthlyIncome,
  toBasePurchasingPower,
} from "./calculations";

const BASE_DATE = "2010-06-15";
const FIFTEEN_YEARS_LATER = "2025-06-15";

describe("reference plan", () => {
  const monthlyReturn = monthlyRate(ANNUAL_RETURN_RATE);
  const monthlyInflation = monthlyRate(ANNUAL_INFLATION_RATE);
  const spendable = spendableMonthlyRate(monthlyReturn, monthlyInflation);

  it("uses compound monthly rates rather than dividing by 12", () => {
    expect(MONTHS_PER_YEAR).toBe(12);
    expect(monthlyReturn).toBeCloseTo(0.007974140428903741, 12);
    expect(monthlyReturn).not.toBeCloseTo(ANNUAL_RETURN_RATE / 12, 8);
    expect(monthlyInflation).toBeCloseTo(0.003674809400436767, 12);
  });

  it("matches the 10% return and 4.5% inflation scenario", () => {
    expect(annualRealReturn(ANNUAL_RETURN_RATE, ANNUAL_INFLATION_RATE)).toBeCloseTo(
      0.05263157894736842,
      12,
    );

    const capitalAtBase = requiredCapital(DEFAULT_MONTHLY_INCOME, spendable);
    expect(capitalAtBase).toBeCloseTo(2_325_943.253447439, 4);
    expect(Math.abs(capitalAtBase - 2_340_000) / 2_340_000).toBeLessThan(0.01);

    expect(elapsedYears(BASE_DATE, FIFTEEN_YEARS_LATER)).toBe(
      DEFAULT_HORIZON_YEARS,
    );
    const factor = inflationFactor(
      ANNUAL_INFLATION_RATE,
      DEFAULT_HORIZON_YEARS,
    );
    const incomeLater = adjustedMonthlyIncome(DEFAULT_MONTHLY_INCOME, factor);
    const capitalLater = requiredCapital(incomeLater, spendable);

    expect(incomeLater).toBeCloseTo(19_352.824430911548, 6);
    expect(incomeLater).toBeCloseTo(19_353, 0);
    expect(capitalLater).toBeCloseTo(4_501_357.14202315, 2);
    expect(Math.abs(capitalLater - 4_520_000) / 4_520_000).toBeLessThan(0.01);
    expect(toBasePurchasingPower(incomeLater, factor)).toBeCloseTo(
      DEFAULT_MONTHLY_INCOME,
      8,
    );
  });
});

describe("elapsed years", () => {
  it("is zero on the base date", () => {
    expect(elapsedYears("2024-02-29", "2024-02-29")).toBe(0);
    expect(inflationFactor(ANNUAL_INFLATION_RATE, 0)).toBe(1);
  });

  it("is negative before the base date and antisymmetric", () => {
    expect(elapsedYears(FIFTEEN_YEARS_LATER, BASE_DATE)).toBe(
      -DEFAULT_HORIZON_YEARS,
    );
    expect(elapsedYears("2024-02-29", "2025-02-28")).toBe(1);
    expect(elapsedYears("2025-02-28", "2024-02-29")).toBe(-1);
  });

  it("counts leap years and month boundaries in actual days", () => {
    expect(elapsedYears("2024-01-31", "2024-03-01")).toBeCloseTo(30 / 366, 12);
    expect(elapsedYears("2023-01-31", "2023-03-01")).toBeCloseTo(29 / 365, 12);
    expect(elapsedYears("2024-02-29", "2025-03-01")).toBeCloseTo(1 + 1 / 365, 12);
    expect(elapsedYears("2024-01-01", "2024-07-01")).toBeCloseTo(182 / 366, 12);
  });

  it("rejects dates that are not real calendar days", () => {
    expect(() => elapsedYears("2023-02-29", "2024-02-29")).toThrow(FinanceError);
    expect(() => elapsedYears("1900-02-29", "1900-03-01")).toThrow(FinanceError);
    expect(() => elapsedYears("2000-02-29", "2001-02-28")).not.toThrow();
    expect(() => elapsedYears("2024-13-01", "2024-12-01")).toThrow(FinanceError);
    expect(() => elapsedYears("2024-1-01", "2024-02-01")).toThrow(FinanceError);
    expect(() => elapsedYears("not-a-date", "2024-01-01")).toThrow(FinanceError);
  });
});

describe("inflation and income", () => {
  it("keeps income unchanged when inflation is zero", () => {
    const factor = inflationFactor(0, 15);
    expect(factor).toBe(1);
    expect(adjustedMonthlyIncome(10_000, factor)).toBe(10_000);
    const spendable = spendableMonthlyRate(monthlyRate(0.1), monthlyRate(0));
    expect(requiredCapital(10_000, spendable)).toBeCloseTo(
      requiredCapital(
        adjustedMonthlyIncome(10_000, inflationFactor(0, 15)),
        spendable,
      ),
      8,
    );
  });

  it("refuses required capital when return does not exceed inflation", () => {
    const equal = spendableMonthlyRate(monthlyRate(0.045), monthlyRate(0.045));
    const below = spendableMonthlyRate(monthlyRate(0.04), monthlyRate(0.045));
    expect(equal).toBe(0);
    expect(below).toBeLessThan(0);
    expect(() => requiredCapital(10_000, equal)).toThrow(FinanceError);
    expect(() => requiredCapital(10_000, below)).toThrow(FinanceError);
    expect(() => supportedMonthlyIncome(1_000_000, equal)).toThrow(FinanceError);
    expect(() => supportedMonthlyIncome(1_000_000, below)).toThrow(FinanceError);
  });
});

describe("portfolio results", () => {
  const spendable = spendableMonthlyRate(
    monthlyRate(ANNUAL_RETURN_RATE),
    monthlyRate(ANNUAL_INFLATION_RATE),
  );
  const capital = requiredCapital(DEFAULT_MONTHLY_INCOME, spendable);

  it("supports no income from an empty portfolio", () => {
    expect(supportedMonthlyIncome(0, spendable)).toBe(0);
    expect(independenceProgress(0, capital)).toBe(0);
    expect(remainingCapital(capital, 0)).toBeCloseTo(capital, 8);
  });

  it("does not cap progress above 100%", () => {
    expect(independenceProgress(capital * 2, capital)).toBeCloseTo(200, 8);
    expect(remainingCapital(capital, capital * 2)).toBeCloseTo(-capital, 6);
  });

  it("separates investment gain from contributions and withdrawals", () => {
    expect(investmentGain(150, 100, 20, 5)).toBe(35);
    expect(investmentGain(90, 100, 0, 0)).toBe(-10);
    expect(investmentGain(200, 100, 80, 30)).toBe(50);
  });
});

describe("invalid inputs", () => {
  it("rejects negative and non-finite values", () => {
    expect(() => monthlyRate(-0.01)).toThrow(FinanceError);
    expect(() => monthlyRate(Number.NaN)).toThrow(FinanceError);
    expect(() => monthlyRate(Number.POSITIVE_INFINITY)).toThrow(FinanceError);
    expect(() => adjustedMonthlyIncome(-1, 1)).toThrow(FinanceError);
    expect(() => requiredCapital(10_000, Number.NaN)).toThrow(FinanceError);
    expect(() => independenceProgress(1, 0)).toThrow(FinanceError);
    expect(() => investmentGain(1, -1, 0, 0)).toThrow(FinanceError);
    expect(() => investmentGain(1, 1, -5, 0)).toThrow(FinanceError);
    expect(() => investmentGain(1, 1, 0, -5)).toThrow(FinanceError);
  });

  it("repeats the same finite result for the same inputs", () => {
    const first = requiredCapital(
      adjustedMonthlyIncome(
        DEFAULT_MONTHLY_INCOME,
        inflationFactor(ANNUAL_INFLATION_RATE, 15),
      ),
      spendableMonthlyRate(
        monthlyRate(ANNUAL_RETURN_RATE),
        monthlyRate(ANNUAL_INFLATION_RATE),
      ),
    );
    const second = requiredCapital(
      adjustedMonthlyIncome(
        DEFAULT_MONTHLY_INCOME,
        inflationFactor(ANNUAL_INFLATION_RATE, 15),
      ),
      spendableMonthlyRate(
        monthlyRate(ANNUAL_RETURN_RATE),
        monthlyRate(ANNUAL_INFLATION_RATE),
      ),
    );
    expect(first).toBe(second);
    expect(Number.isFinite(first)).toBe(true);
  });
});
