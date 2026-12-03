import type { AsaasDuplicateSubscription } from "@/services/commercialApi";

type SaleSubscriptionRef = {
  id: string;
  asaasSubscriptionId?: string | null;
};

export function duplicateSaleIds(
  sales: SaleSubscriptionRef[],
  duplicates: AsaasDuplicateSubscription[],
): Set<string> {
  const saleIds = new Set(duplicates.map((item) => item.saleId).filter(Boolean));
  const subscriptionIds = new Set<string>();
  for (const item of duplicates) {
    for (const id of item.subscriptionIds) {
      if (id) subscriptionIds.add(id);
    }
    if (item.linkedSubscriptionId) subscriptionIds.add(item.linkedSubscriptionId);
  }

  const matched = new Set<string>();
  for (const sale of sales) {
    const subscriptionId = sale.asaasSubscriptionId?.trim() ?? "";
    if (saleIds.has(sale.id) || (subscriptionId && subscriptionIds.has(subscriptionId))) {
      matched.add(sale.id);
    }
  }
  return matched;
}
