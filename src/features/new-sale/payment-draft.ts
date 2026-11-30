import type { SalePaymentDraft } from "./types";

export function hasConfiguredPayment(payment: SalePaymentDraft) {
  return Number(payment.amount) > 0 && Boolean(payment.gateway && payment.paymentType && payment.dueDate
    && (payment.gateway === "APPMAX" || payment.billingType));
}
