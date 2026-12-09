import { reportPeriodQuery } from "@/features/dashboard/period";
import { normalizeDetailedReport, type DetailedReport } from "@/features/dashboard/reportModel";
import { apiRequest } from "@/lib/http";

const CORE_API_URL = import.meta.env.VITE_CORE_API_URL as string;

export type DetailedReportRequest = {
  from: string;
  to: string;
  /** Seller external id. Omitted for every seller. */
  sellerId?: string;
  signal?: AbortSignal;
};

export function detailedReportPath(input: Omit<DetailedReportRequest, "signal">): string {
  const params = new URLSearchParams();
  const period = reportPeriodQuery(input.from, input.to);
  if (period) {
    params.set("from", period.from);
    params.set("to", period.to);
  }
  if (input.sellerId) params.set("sellerId", input.sellerId);
  const query = params.toString();
  return `/sales/reports/detailed${query ? `?${query}` : ""}`;
}

export async function fetchDetailedReport(input: DetailedReportRequest): Promise<DetailedReport> {
  const payload = await apiRequest<unknown>(CORE_API_URL, detailedReportPath(input), {
    signal: input.signal,
  });
  return normalizeDetailedReport(payload);
}
