import type { SalePayment, SaleRecord } from "@/services/commercialApi";
import { t, type MessageKey } from "@/i18n";
import { toNumberOrZero } from "@/shared/utils/number";
import { getPaymentGrossValue, toPaymentGrossValueContext } from "@/shared/utils/payment";
import { isCancelledStatus } from "@/features/sales/utils/commissionStatus";

const SALE_STATUS_KEYS: Record<string, MessageKey> = {
  ACTIVE: "sales.status.active",
  PENDING: "sales.status.pending",
  PAID: "sales.status.paid",
  PAGA: "sales.status.paid",
  CONCLUDED: "sales.status.concluded",
  CANCELLED: "sales.status.cancelled",
  CANCELED: "sales.status.cancelled",
  ARCHIVED: "sales.status.archived",
  OVERDUE: "sales.status.overdue",
};

export function saleStatusLabel(status?: string | null): string {
  const normalized = String(status ?? "").trim().toUpperCase();
  const key = SALE_STATUS_KEYS[normalized];
  return key ? t(key) : t("sales.status.unknown");
}

export type SalePaymentsProgress = {
  paid: number;
  total: number;
  pending: number;
};

function progressExcludingCancelled(payments: SalePayment[]): SalePaymentsProgress {
  const active = payments.filter((payment) => !isCancelledStatus(payment.status));
  const paid = active.filter((payment) => String(payment.status).toUpperCase() === "PAID").length;
  return {
    paid,
    total: active.length,
    pending: active.length - paid,
  };
}

export function getSubscriptionPaymentsProgress(sale: SaleRecord): SalePaymentsProgress | null {
  const subscriptions = (sale.payments ?? []).filter(
    (payment) => String(payment.type).toUpperCase() === "SUBSCRIPTION",
  );
  if (subscriptions.length === 0) {
    return null;
  }

  return progressExcludingCancelled(subscriptions);
}

export function getSalePaymentsProgress(sale: SaleRecord) {
  const payments = sale.payments ?? [];
  if (payments.length) {
    return {
      ...progressExcludingCancelled(payments),
      subscriptionOnly: payments.every((payment) => payment.type === "SUBSCRIPTION"),
    };
  }

  const summary = sale.financialSummary?.payments;
  return {
    paid: summary?.paid ?? 0,
    total: summary?.total ?? 0,
    pending: summary?.pending ?? 0,
    subscriptionOnly: Boolean(summary?.total && summary.total === summary.subscriptionTotal),
  };
}

export const isPaymentEligibleForMonthBilling = (payment: SaleRecord["payments"][number]): boolean => {
  if (!payment.commission) {
    return false;
  }

  if (String(payment.type).toUpperCase() === "SUBSCRIPTION") {
    return String(payment.status).toUpperCase() === "PAID";
  }

  return true;
};

export const getSaleNetContractValue = (sale: SaleRecord): number => {
  if (sale.financialSummary?.netContractValue != null) {
    return toNumberOrZero(sale.financialSummary.netContractValue);
  }

  const paymentContext = toPaymentGrossValueContext(sale.payments ?? []);
  let gross = 0;
  let fees = 0;

  paymentContext.forEach((payment, index) => {
    const source = sale.payments?.[index];
    const paymentGross = getPaymentGrossValue(payment, paymentContext);
    const feeRate = toNumberOrZero(source?.gatewayFeeRateSnapshot ?? source?.gatewayFee?.feeRate);
    gross += paymentGross;
    fees += paymentGross * (feeRate / 100);
  });

  return gross - fees;
};

export const formatSalePaymentsProgress = (sale: SaleRecord): string => {
  const { paid, total, subscriptionOnly } = getSalePaymentsProgress(sale);
  return `${paid}/${total} ${subscriptionOnly ? "assin. pagas" : "parcelas pagas"}`;
};

export function saleHasCancelledPayments(sale: SaleRecord, type?: string): boolean {
  return (sale.payments ?? []).some((payment) => {
    if (!isCancelledStatus(payment.status)) {
      return false;
    }

    if (!type) {
      return true;
    }

    return String(payment.type).toUpperCase() === type.toUpperCase();
  });
}

export const getSaleContractValue = (sale: SaleRecord): number => {
  const paymentContext = toPaymentGrossValueContext(sale.payments ?? []);
  const activeGross = paymentContext.reduce((acc, payment, index) => {
    if (isCancelledStatus(sale.payments?.[index]?.status)) {
      return acc;
    }

    return acc + getPaymentGrossValue(payment, paymentContext);
  }, 0);
  const cancelledGross = paymentContext.reduce((acc, payment, index) => {
    if (!isCancelledStatus(sale.payments?.[index]?.status)) {
      return acc;
    }

    return acc + getPaymentGrossValue(payment, paymentContext);
  }, 0);
  const contract = toNumberOrZero(sale.contractValue);

  if (contract > 0) {
    return Math.max(0, contract - cancelledGross);
  }

  return activeGross;
};

function commissionCountsTowardTotal(
  status: string | null | undefined,
  paymentStatus?: string | null,
): boolean {
  return !isCancelledStatus(status) && !isCancelledStatus(paymentStatus);
}

/** Effective rate on the recorded BRL base, before the commission was deducted. */
export function getRecordedCommissionRate(sale: SaleRecord): number | null {
  const commissions = new Map((sale.commissions ?? []).map(row => [row.paymentId, row]));
  let netTotal = 0;
  let commissionTotal = 0;
  for (const payment of sale.payments ?? []) {
    const commission = commissions.get(payment.id) ?? payment.commission;
    if (!commission || !commissionCountsTowardTotal(commission.status, payment.status)) continue;
    // Only unnumbered installment rows store a unit price for the entire block.
    const units = payment.type === "INSTALLMENT" && !payment.installmentNumber
      ? payment.totalInstallments ?? 1 : 1;
    const fee = payment.gatewayFeeRateSnapshot;
    if (fee == null || fee === "") return null;
    const net = Number(payment.amount) * units * (1 - Number(fee) / 100);
    netTotal += net;
    commissionTotal += Number(commission.amount);
  }
  const rate = 100 * commissionTotal / netTotal;
  return netTotal > 0 && Number.isFinite(rate) ? Number(rate.toFixed(2)) : null;
}

export const getSaleCommissionValue = (sale: SaleRecord): number => {
  const payments = sale.payments ?? [];
  const paymentStatusById = new Map(payments.map((payment) => [payment.id, payment.status]));
  const commissions = sale.commissions ?? [];

  if (commissions.length > 0) {
    return commissions.reduce((acc, commission) => {
      if (!commissionCountsTowardTotal(commission.status, paymentStatusById.get(commission.paymentId))) {
        return acc;
      }

      return acc + toNumberOrZero(commission.amount);
    }, 0);
  }

  return payments.reduce((acc, payment) => {
    if (!payment.commission || !commissionCountsTowardTotal(payment.commission.status, payment.status)) {
      return acc;
    }

    return acc + toNumberOrZero(payment.commission?.amount);
  }, 0);
};

export const getPrimaryClientName = (sale: SaleRecord): string =>
  sale.clients?.[0]?.nameCiphertext?.trim() || t("sales.card.clientFallback");

export const getPrimaryClientPhone = (sale: SaleRecord): string =>
  sale.clients?.[0]?.telefone?.trim() || "";

export function saleClientNames(sale: Pick<SaleRecord, "clients">): string[] {
  return (sale.clients ?? [])
    .map((client) => client.nameCiphertext?.trim())
    .filter((name): name is string => Boolean(name));
}

export const getSaleCustomerNames = (sale: SaleRecord): string => {
  const names = saleClientNames(sale);

  if (names.length === 0) {
    return t("sales.card.unknownClient");
  }

  if (names.length === 1) {
    return names[0];
  }

  return `${names[0]} +${names.length - 1}`;
};

export const getSaleProductName = (sale: SaleRecord): string => {
  const item = sale.items?.[0];
  if (!item) return t("sales.card.unknownProduct");
  if (item.kind === "module") {
    return item.moduleName?.trim() || item.name?.trim() || item.courseName?.trim() || t("sales.card.unknownProduct");
  }
  if (item.kind === "course" || item.courseId) {
    return item.courseName?.trim() || item.name?.trim() || t("sales.card.unknownProduct");
  }
  return item.product?.name ?? t("sales.card.unknownProduct");
};

export const SELF_SERVICE_SELLER_LABEL = "Self-service";

type SaleOriginSource = {
  origin?: string | null;
  channel?: string | null;
};

/** `origin` do back tem prioridade; `channel` cobre respostas antigas. */
export function readSaleOrigin(sale: SaleOriginSource): "SELLER" | "SELF_SERVICE" | null {
  const origin = String(sale.origin ?? "").trim().toUpperCase();
  if (origin === "SELLER" || origin === "SELF_SERVICE") {
    return origin;
  }

  const channel = String(sale.channel ?? "").trim().toUpperCase();
  if (channel === "SELLER" || channel === "SELF_SERVICE") {
    return channel;
  }

  return null;
}

export function saleAllowsStripeCheckoutLink(sale: SaleOriginSource): boolean {
  return readSaleOrigin(sale) !== "SELF_SERVICE";
}

export function isSelfServiceSale(sale: Pick<SaleRecord, "sellerId" | "origin" | "channel">): boolean {
  const origin = readSaleOrigin(sale);
  if (origin === "SELF_SERVICE") {
    return true;
  }
  if (origin === "SELLER") {
    return false;
  }

  return sale.sellerId == null || String(sale.sellerId).trim() === "";
}

export const getSaleSellerInfo = (sale: SaleRecord): string => {
  if (isSelfServiceSale(sale)) {
    return SELF_SERVICE_SELLER_LABEL;
  }

  if (!sale.seller) {
    return t("sales.card.sellerUnknown");
  }

  if (sale.seller.name) {
    return `${sale.seller.name} (${sale.seller.email || t("sales.card.noEmail")})`;
  }

  return sale.seller.email || t("sales.card.sellerUnknown");
};

export const saleHasPaidRecords = (sale: SaleRecord): boolean => {
  const paidPayment = (sale.payments ?? []).some(
    (payment) => String(payment.status).toUpperCase() === "PAID",
  );
  const paidCommission = (sale.commissions ?? []).some(
    (commission) => String(commission.status).toUpperCase() === "PAID",
  )
    || (sale.payments ?? []).some(
      (payment) => String(payment.commission?.status ?? "").toUpperCase() === "PAID",
    );

  return paidPayment || paidCommission;
};

export const saleHasActiveSubscription = (sale: SaleRecord): boolean =>
  Boolean(sale.asaasSubscriptionId)
  || (sale.payments ?? []).some((payment) => {
    const type = String(payment.type).toUpperCase();
    return type === "SUBSCRIPTION" || Boolean(payment.ciclo);
  });
