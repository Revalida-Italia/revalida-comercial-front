import type { AsaasDuplicateCustomer } from "@/services/commercialApi";

const ASAAS_DUPLICATES_UNAVAILABLE = new Set([
  "ASAAS_NOT_CONFIGURED",
  "ASAAS_PRODUCTION_FORBIDDEN",
]);

/** Sale ids whose customer has more than one active subscription. Matched by sale id only. */
export function duplicateSaleIds(customers: AsaasDuplicateCustomer[]): Set<string> {
  return new Set(
    customers
      .filter((item) => item.duplicate && item.saleId)
      .map((item) => item.saleId),
  );
}

export function asaasDuplicatesUnavailable(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const record = error as { status?: number; code?: string; message?: string };
  if (record.status !== 503) return false;
  const code = record.code || record.message || "";
  return ASAAS_DUPLICATES_UNAVAILABLE.has(code);
}
