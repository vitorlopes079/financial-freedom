import { describe, expect, it } from "vitest";
import {
  chartSeries,
  chartWindow,
  dashboardOnDate,
  latestOnOrBefore,
  planOnDate,
} from "./dashboard";
import { addMonths, formatLongDate, monthGrid, weekday } from "./dates";
import { supportedMonthlyIncome, toBasePurchasingPower } from "./calculations";

const goal = { baseDate: "2024-06-15", monthlyIncome: 10_000 };
const today = "2026-12-17";

describe("civil dates", () => {
  it("keeps month boundaries and leap days on the calendar", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2024-02-29", -12)).toBe("2023-02-28");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(weekday("2026-12-17")).toBe(4);
    expect(monthGrid("2024-02-15")).toContain("2024-02-29");
    expect(formatLongDate("2026-12-17")).toBe("17 de dezembro de 2026");
  });
});

describe("chart window", () => {
  it("ends on the selected date and starts twelve months earlier", () => {
    expect(chartWindow("2026-12-17")).toEqual({
      start: "2025-12-17",
      end: "2026-12-17",
    });
    expect(chartWindow("2024-02-29").start).toBe("2023-02-28");
    expect(chartWindow("2026-03-31")).toEqual({
      start: "2025-03-31",
      end: "2026-03-31",
    });
  });
});

describe("required capital over time", () => {
  it("grows with inflation after the base date and shrinks before it", () => {
    const before = planOnDate(goal, "2023-06-15");
    const base = planOnDate(goal, goal.baseDate);
    const after = planOnDate(goal, "2025-06-15");

    expect(base.desiredIncome).toBeCloseTo(10_000, 6);
    expect(before.requiredCapital).toBeLessThan(base.requiredCapital);
    expect(after.requiredCapital).toBeGreaterThan(base.requiredCapital);
    expect(after.desiredIncome).toBeCloseTo(10_000 * 1.045, 6);
  });

  it("keeps supported income consistent with required capital and base purchasing power", () => {
    const plan = planOnDate(goal, "2026-12-17");
    const supported = supportedMonthlyIncome(plan.requiredCapital, plan.spendableRate);

    expect(supported).toBeCloseTo(plan.desiredIncome, 6);
    expect(toBasePurchasingPower(supported, plan.factor)).toBeCloseTo(
      goal.monthlyIncome,
      6,
    );
  });
});

describe("recorded portfolio", () => {
  const rows = [
    { date: "2025-11-02", amount: 100 },
    { date: "2026-11-02", amount: 400 },
    { date: "2026-11-20", amount: 500 },
    { date: "2026-12-01", amount: 0 },
  ];

  it("uses only the latest snapshot on or before the selected date", () => {
    expect(latestOnOrBefore(rows, "2026-11-20")?.amount).toBe(500);
    expect(latestOnOrBefore(rows, "2026-11-10")?.amount).toBe(400);
    expect(latestOnOrBefore(rows, "2025-01-01")).toBeNull();
    expect(latestOnOrBefore([], "2026-12-17")).toBeNull();
  });

  it("treats a zero balance as recorded and leaves an empty history unavailable", () => {
    const zero = dashboardOnDate(goal, rows, "2026-12-01", today);
    expect(zero.portfolio?.amount).toBe(0);
    expect(zero.portfolio?.supportedIncome).toBe(0);
    expect(zero.portfolio?.progress).toBe(0);
    expect(zero.portfolio?.remaining).toBeCloseTo(zero.requiredCapital, 4);

    const empty = dashboardOnDate(goal, [], "2026-12-17", today);
    expect(empty.portfolio).toBeNull();
    expect(empty.requiredCapital).toBeGreaterThan(0);
  });

  it("does not cap progress above 100% and reports a surplus", () => {
    const required = planOnDate(goal, "2026-11-20").requiredCapital;
    const ahead = dashboardOnDate(
      goal,
      [{ date: "2026-11-20", amount: required * 1.5 }],
      "2026-11-20",
      today,
    );
    expect(ahead.portfolio?.progress).toBeCloseTo(150, 4);
    expect(ahead.portfolio?.remaining).toBeLessThan(0);
  });

  it("keeps a future date on the recorded snapshot instead of inventing a balance", () => {
    const future = dashboardOnDate(goal, rows, "2027-06-01", today);
    expect(future.future).toBe(true);
    expect(future.portfolio?.snapshotDate).toBe("2026-12-01");
    expect(future.portfolio?.amount).toBe(0);
    expect(future.requiredCapital).toBeGreaterThan(
      planOnDate(goal, "2026-12-01").requiredCapital,
    );
  });
});

describe("chart series", () => {
  const rows = [
    { date: "2024-01-01", amount: 10 },
    { date: "2026-11-02", amount: 400 },
    { date: "2026-11-20", amount: 500 },
    { date: "2027-01-15", amount: 900 },
  ];

  it("includes both snapshots in one month and leaves gaps null", () => {
    const series = chartSeries(goal, rows, "2026-12-17");
    expect(series.start).toBe("2025-12-17");
    expect(series.end).toBe("2026-12-17");
    expect(series.points.at(-1)?.date).toBe("2026-12-17");
    expect(series.points.map((point) => point.date)).toEqual(
      [...series.points.map((point) => point.date)].sort(),
    );

    const november = series.points.filter((point) => point.date.startsWith("2026-11"));
    expect(november.filter((point) => point.actual !== null).map((point) => point.actual)).toEqual([
      400, 500,
    ]);
    expect(series.points.find((point) => point.date === "2026-12-17")?.actual).toBeNull();
    expect(series.points.some((point) => point.date === "2024-01-01")).toBe(false);
    expect(series.points.some((point) => point.date === "2027-01-15")).toBe(false);
    expect(series.points.every((point) => point.requiredCapital > 0)).toBe(true);
  });

  it("still draws required capital when the portfolio history is empty", () => {
    const series = chartSeries(goal, [], "2026-03-31");
    expect(series.points.length).toBe(13);
    expect(series.points.every((point) => point.actual === null)).toBe(true);
    expect(series.points[0]?.date).toBe("2025-03-31");
    expect(series.points.at(-1)?.date).toBe("2026-03-31");
    expect(series.points.at(-1)!.requiredCapital).toBeGreaterThan(
      series.points[0]!.requiredCapital,
    );
  });

  it("does not place a recorded value on a future selected date", () => {
    const series = chartSeries(goal, rows, "2027-06-01");
    const end = series.points.at(-1);
    expect(end?.date).toBe("2027-06-01");
    expect(end?.actual).toBeNull();
    expect(series.points.find((point) => point.date === "2026-11-20")?.actual).toBe(500);
  });
});
