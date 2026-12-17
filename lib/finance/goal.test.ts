import { describe, expect, it } from "vitest";
import { DEFAULT_MONTHLY_INCOME } from "./constants";
import { projectGoal, validateGoalInput } from "./goal";

describe("validateGoalInput", () => {
  it("accepts a calendar date and a positive income with cents", () => {
    expect(validateGoalInput("2024-02-29", "10000.50")).toEqual({
      ok: true,
      value: { baseDate: "2024-02-29", monthlyIncome: 10000.5 },
    });
  });

  it("rejects impossible dates, zero, and extra precision", () => {
    expect(validateGoalInput("2023-02-29", "10000").ok).toBe(false);
    expect(validateGoalInput("2024-06-15", "0").ok).toBe(false);
    expect(validateGoalInput("2024-06-15", "-10").ok).toBe(false);
    expect(validateGoalInput("2024-06-15", "10.555").ok).toBe(false);
    expect(validateGoalInput("2024-06-15", "Infinity").ok).toBe(false);
  });
});

describe("projectGoal", () => {
  it("matches the reference plan for the default income", () => {
    const projection = projectGoal(DEFAULT_MONTHLY_INCOME);
    expect(projection.capitalAtBase).toBeCloseTo(2_325_943.253447439, 4);
    expect(projection.adjustedIncome).toBeCloseTo(19_352.824430911548, 6);
    expect(projection.capitalAtHorizon).toBeCloseTo(4_501_357.14202315, 2);
  });
});
