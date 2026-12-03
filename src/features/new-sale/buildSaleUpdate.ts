import type { BillingType, SubscriptionCycle, UpdateSalePayment } from "@/services/commercialApi";
import type { ExchangeRates } from "@/services/exchangeRatesApi";
import { brlAmountForSave } from "./mapSaleToForm";
import type { SalePaymentDraft } from "./types";

/**
 * Status sent on save. An existing payment keeps the status loaded from the sale.
 * A new row omits status, and a missing loaded status is not filled in with Pending.
 */
/** A stored row that already has its place in a block. Sending the block size again makes the API expand it into N new payments. */
export function isIssuedCharge(payment: SalePaymentDraft): boolean {
  return Boolean(payment.id) && Number(payment.installmentNumber) > 0;
}

export function paymentStatusForUpdate(payment: SalePaymentDraft): string | undefined {
  if (!payment.id) return undefined;

  const loaded = payment.loadedStatus?.trim() ?? "";
  const current = payment.status?.trim() ?? "";
  const value = current || loaded;
  if (!value) return undefined;
  if (!loaded && value === "PENDING") return undefined;
  return value;
}

export function buildUpdateSalePayments(
  payments: SalePaymentDraft[],
  options: {
    rates?: ExchangeRates | null;
    saveExchange: boolean;
    originalCurrency?: "USD" | "EUR";
  },
): UpdateSalePayment[] {
  return payments
    .filter((payment) => Number(payment.amount) > 0 && payment.gateway && payment.paymentType)
    .map((payment) => {
      const rawAmount = Number(payment.amount);
      const inputCurrency = payment.inputCurrency || "BRL";
      const amountInBrl = brlAmountForSave(payment, options.rates);
      const recurring = payment.paymentType === "INSTALLMENT" || payment.paymentType === "SUBSCRIPTION";
      const status = paymentStatusForUpdate(payment);
      const blockSize = Number(payment.totalInstallments || "1");

      return {
        ...(payment.id ? { id: payment.id } : {}),
        type: payment.paymentType,
        gateway: payment.gateway,
        amount: amountInBrl,
        ...(options.saveExchange && options.originalCurrency && inputCurrency === options.originalCurrency
          ? { originalAmount: rawAmount }
          : {}),
        ...(payment.dueDate ? { dueDate: payment.dueDate } : {}),
        ...(payment.paymentDate ? { paymentDate: payment.paymentDate } : {}),
        ...(status ? { status } : {}),
        ...(payment.notes?.trim() ? { notes: payment.notes.trim() } : {}),
        ...(payment.billingType && payment.gateway !== "APPMAX"
          ? { billingType: payment.billingType as BillingType }
          : {}),
        ...(payment.paymentType === "SUBSCRIPTION" && payment.ciclo ? { ciclo: payment.ciclo as SubscriptionCycle } : {}),
        ...(recurring && !isIssuedCharge(payment) ? { totalInstallments: blockSize } : {}),
        ...(payment.installmentNumber ? { installmentNumber: payment.installmentNumber } : {}),
        ...(payment.linkPagamento ? { linkPagamento: payment.linkPagamento } : {}),
        ...(payment.cobrancaExternalId ? { cobrancaExternalId: payment.cobrancaExternalId } : {}),
        ...(payment.paymentType === "SUBSCRIPTION" && payment.asaasSubscriptionId
          ? { asaasSubscriptionId: payment.asaasSubscriptionId }
          : {}),
      };
    });
}
