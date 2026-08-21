export interface TimestampParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
  hasTime: boolean;
}

export type TimestampSortDirection = "asc" | "desc";

/**
 * Parses a timestamp as wall-clock fields without applying timezone conversion.
 */
export function parseTimestamp(value: string): TimestampParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(value.trim());
  if (match === null) {
    return null;
  }

  const [, yearText, monthText, dayText, hourText, minuteText, secondText, fractionText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText ?? 0);
  const minute = Number(minuteText ?? 0);
  const second = Number(secondText ?? 0);
  const millisecond = Number((fractionText ?? "").padEnd(3, "0").slice(0, 3));
  const daysInMonth = month >= 1 && month <= 12 ? getDaysInMonth(year, month) : 0;

  if (day < 1 || day > daysInMonth || hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond,
    hasTime: hourText !== undefined,
  };
}

/**
 * Compares timestamp strings by wall-clock fields and keeps invalid values last.
 */
export function compareTimestamps(left: string, right: string, direction: TimestampSortDirection): number {
  const leftParts = parseTimestamp(left);
  const rightParts = parseTimestamp(right);
  if (leftParts !== null && rightParts !== null) {
    const fields: Array<keyof Omit<TimestampParts, "hasTime">> = ["year", "month", "day", "hour", "minute", "second", "millisecond"];
    for (const field of fields) {
      const difference = leftParts[field] - rightParts[field];
      if (difference !== 0) {
        return direction === "asc" ? difference : -difference;
      }
    }
    return 0;
  }
  if (leftParts === null && rightParts !== null) return 1;
  if (leftParts !== null && rightParts === null) return -1;
  return direction === "asc" ? left.localeCompare(right) : right.localeCompare(left);
}

function getDaysInMonth(year: number, month: number): number {
  if (month === 2) {
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}
