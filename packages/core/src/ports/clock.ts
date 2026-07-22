/**
 * Clock adapter used by core to avoid hard-coding system time in use cases.
 */
export interface ClockPort {
  /** Returns the current time. */
  now(): Date;
}

export const systemClock: ClockPort = {
  now: () => new Date(),
};

/**
 * Reads the injected clock and returns a local timestamp string.
 */
export function nowLocalTimestamp(clock: ClockPort): string {
  return formatLocalTimestamp(clock.now());
}

/**
 * Formats a date as `YYYY-MM-DD HH:mm:ss` in the host local timezone.
 */
function formatLocalTimestamp(date: Date): string {
  const year = date.getFullYear();
  const month = padDatePart(date.getMonth() + 1);
  const day = padDatePart(date.getDate());
  const hour = padDatePart(date.getHours());
  const minute = padDatePart(date.getMinutes());
  const second = padDatePart(date.getSeconds());
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

/**
 * Pads a date/time component to two digits.
 */
function padDatePart(value: number): string {
  return String(value).padStart(2, "0");
}
