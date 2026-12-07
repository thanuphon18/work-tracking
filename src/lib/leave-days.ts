import { addDays } from "./time";

export const HALF_DAY_LABEL = { am: "ครึ่งเช้า", pm: "ครึ่งบ่าย" } as const;

/**
 * Working days (Mon–Fri) from start to end inclusive; a half-day request counts 0.5.
 * Public holidays are not excluded.
 */
export function countLeaveDays(start: string, end: string, halfDay: "am" | "pm" | null): number {
  if (end < start) return 0;
  if (halfDay) return isWeekend(start) ? 0 : 0.5;
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (!isWeekend(d)) n++;
  }
  return n;
}

function isWeekend(day: string): boolean {
  const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
  return wd === 0 || wd === 6;
}

export function formatDays(n: number): string {
  return `${Number.isInteger(n) ? n : n.toFixed(1)} วัน`;
}
