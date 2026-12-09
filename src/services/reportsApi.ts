import { normalizeDetailedReport, type DetailedReport } from "@/features/dashboard/reportModel";
import { apiRequest } from "@/lib/http";
import type { DisplayCurrency } from "@/services/exchangeRatesApi";

const CORE_API_URL = import.meta.env.VITE_CORE_API_URL as string;

export type DetailedReportRequest = {
  from: string;
  to: string;
  sellerId?: string;
  displayCurrency?: DisplayCurrency;
  signal?: AbortSignal;
};

export function detailedReportPath(input: Omit<DetailedReportRequest, "signal">): string {
  const params = new URLSearchParams();
  params.set("from", input.from);
  params.set("to", input.to);
  if (input.sellerId) params.set("sellerId", input.sellerId);
  if (input.displayCurrency) params.set("displayCurrency", input.displayCurrency);
  return `/reports/detailed?${params.toString()}`;
}

export async function fetchDetailedReport(input: DetailedReportRequest): Promise<DetailedReport> {
  const payload = await apiRequest<unknown>(CORE_API_URL, detailedReportPath(input), {
    signal: input.signal,
  });
  return normalizeDetailedReport(payload);
}
