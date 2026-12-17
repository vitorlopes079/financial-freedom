import { FinanceError, isValidCivilDate } from "./calculations";

export type CivilParts = {
  year: number;
  month: number;
  day: number;
};

const MONTHS_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
] as const;

const MONTHS_LONG = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

export function civilParts(value: string): CivilParts {
  if (!isValidCivilDate(value)) {
    throw new FinanceError("invalid_date", "Date must be YYYY-MM-DD.");
  }
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

export function formatCivilDate(parts: CivilParts): string {
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function formatLongDate(value: string): string {
  const { year, month, day } = civilParts(value);
  return `${day} de ${MONTHS_LONG[month - 1]} de ${year}`;
}

export function formatMonthYear(value: string): string {
  const { year, month } = civilParts(value);
  return `${MONTHS_LONG[month - 1]} de ${year}`;
}

export function formatChartDate(value: string): string {
  const { month, day } = civilParts(value);
  return `${day} ${MONTHS_SHORT[month - 1]}`;
}

export function formatSlashDate(value: string): string {
  const { year, month, day } = civilParts(value);
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}

/** Same civil day, shifted by calendar months. Short months clamp the day. */
export function addMonths(value: string, months: number): string {
  const current = civilParts(value);
  const index = current.year * 12 + (current.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  return formatCivilDate({
    year,
    month,
    day: Math.min(current.day, daysInMonth(year, month)),
  });
}

export function addDays(value: string, days: number): string {
  let { year, month, day } = civilParts(value);
  let remaining = days;

  while (remaining > 0) {
    const room = daysInMonth(year, month) - day;
    if (remaining <= room) {
      day += remaining;
      remaining = 0;
      break;
    }
    remaining -= room + 1;
    day = 1;
    month += 1;
    if (month === 13) {
      month = 1;
      year += 1;
    }
  }

  while (remaining < 0) {
    if (day + remaining >= 1) {
      day += remaining;
      remaining = 0;
      break;
    }
    remaining += day;
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
    day = daysInMonth(year, month);
  }

  return formatCivilDate({ year, month, day });
}

/** 0 = Sunday … 6 = Saturday. Independent of the host timezone. */
export function weekday(value: string): number {
  return (dayNumber(civilParts(value)) + 4) % 7;
}

/**
 * Weeks of the month containing `value`, Monday through Sunday.
 * Leading and trailing days belong to the adjacent months.
 */
export function monthGrid(value: string): string[] {
  const { year, month } = civilParts(value);
  const first = formatCivilDate({ year, month, day: 1 });
  const lead = (weekday(first) + 6) % 7;
  const days: string[] = [];
  let cursor = addDays(first, -lead);
  const total = Math.ceil((lead + daysInMonth(year, month)) / 7) * 7;
  for (let index = 0; index < total; index += 1) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function daysInMonth(year: number, month: number): number {
  const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (month === 2 && isLeapYear(year)) return 29;
  return lengths[month - 1] ?? 0;
}

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/** Days since 1970-01-01. 1970-01-01 itself is 0 and was a Thursday. */
function dayNumber(date: CivilParts): number {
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
