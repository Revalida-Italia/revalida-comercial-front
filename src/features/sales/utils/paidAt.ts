/** Local calendar date as ISO `YYYY-MM-DD`. */
export function todayIsoDate(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** True when `value` is an ISO date that is today or earlier in the local calendar. */
export function isIsoDateOnOrBeforeToday(value: string, now = new Date()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && value <= todayIsoDate(now);
}
