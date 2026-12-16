import { isIsoDate } from "@/features/contracts/contractDates";
import { todayIso } from "./courses/dates";

/**
 * Calendar day sent as `soldAt`.
 * Keeps a chosen ISO date (or the date prefix of a timestamp).
 * An empty or invalid value becomes today in America/Sao_Paulo,
 * so the API does not fall back to the earliest installment.
 */
export function resolveSoldAt(value?: string | null, now = new Date()): string {
  const date = (value ?? "").trim().slice(0, 10);
  return isIsoDate(date) ? date : todayIso(now);
}
