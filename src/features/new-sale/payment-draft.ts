import type { SalePaymentDraft } from "./types";
import { installmentLimit, supportsPaymentType } from "./constants";

export function hasConfiguredPayment(payment: SalePaymentDraft) {
  if (!supportsPaymentType(payment.gateway, payment.paymentType)) return false;
  if (["INSTALLMENT", "SUBSCRIPTION"].includes(payment.paymentType)) {
    const count = Number(payment.totalInstallments);
    if (!Number.isInteger(count) || count < 1 || count > installmentLimit(payment.gateway)) return false;
  }
  return Number(payment.amount) > 0 && Boolean(payment.gateway && payment.paymentType && payment.dueDate
    && (payment.gateway === "APPMAX" || payment.billingType));
}
