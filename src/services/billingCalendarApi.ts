import { apiRequest } from "@/lib/http";
import { dedupeInstallments, subtractRemovedInstallments } from "@/shared/utils/installmentDuplicates";
import type {
  GetMonthlyBillingInput,
  MonthlyBillingResponse,
} from "@/features/billing-calendar/types";

const CORE_API_URL = import.meta.env.VITE_CORE_API_URL as string;
const BILLING_CALENDAR_BASE_PATH = "/api/billing-calendar";

export type SalePaymentStatusUpdate = "PAID" | "PENDING";

export type UpdateSalePaymentStatusInput = {
  saleId: string;
  paymentId: string;
  status: SalePaymentStatusUpdate;
  /** ISO date (YYYY-MM-DD) chosen when marking the payment as paid. */
  paidAt?: string;
};

export type UpdatedSalePayment = {
  id: string;
  saleId: string;
  status: string;
  paymentDate?: string | null;
  amount?: number | string;
  type?: string | null;
  dueDate?: string | null;
  commission?: {
    id: string;
    status?: string | null;
    paidAt?: string | null;
  } | null;
};

interface PaymentStatusResponseWrapper {
  success?: boolean;
  data?: {
    payment?: UpdatedSalePayment;
  };
}

interface MonthlyResponseWrapper {
  data?: Partial<MonthlyBillingResponse>;
  success?: boolean;
}

function toNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizeMonthlyBillingResponse(
  payload: MonthlyBillingResponse | MonthlyResponseWrapper | Partial<MonthlyBillingResponse>,
  input: GetMonthlyBillingInput,
): MonthlyBillingResponse {
  const base = "data" in (payload as MonthlyResponseWrapper)
    ? ((payload as MonthlyResponseWrapper).data ?? {})
    : (payload as Partial<MonthlyBillingResponse>);

  const totals = base.totals ?? {
    paidCount: 0,
    pendingCount: 0,
    overdueCount: 0,
    paidAmount: 0,
    pendingAmount: 0,
    overdueAmount: 0,
  };
  const events = Array.isArray(base.events)
    ? base.events.map((event) => ({
      ...event,
      amount: toNumber(event.amount),
      instanceId: event.instanceId || event.paymentId,
      saleId: event.saleId || event.sale?.id || "",
      paymentId: event.paymentId || event.instanceId,
    }))
    : [];
  const uniqueEvents = dedupeInstallments(events);
  const openTotals = subtractRemovedInstallments({
    pendingCount: toNumber(totals.pendingCount),
    pendingAmount: toNumber(totals.pendingAmount),
    overdueCount: toNumber(totals.overdueCount),
    overdueAmount: toNumber(totals.overdueAmount),
  }, uniqueEvents.removed);
  const removedByDate = uniqueEvents.removed.reduce<Record<string, { pending: number; overdue: number; amount: number }>>((acc, event) => {
    const date = String(event.scheduledDate ?? "").slice(0, 10);
    if (!date) return acc;
    const bucket = acc[date] ?? { pending: 0, overdue: 0, amount: 0 };
    const status = String(event.status ?? "").toUpperCase();
    bucket.amount += toNumber(event.amount);
    if (status === "PENDING") bucket.pending += 1;
    if (status === "OVERDUE") bucket.overdue += 1;
    acc[date] = bucket;
    return acc;
  }, {});

  return {
    month: typeof base.month === "number" ? base.month : input.month,
    year: typeof base.year === "number" ? base.year : input.year,
    paymentTypes: Array.isArray(base.paymentTypes) ? base.paymentTypes : ["SUBSCRIPTION"],
    totalAmount: toNumber(base.totalAmount),
    totals: {
      paidCount: toNumber(totals.paidCount),
      pendingCount: openTotals.pendingCount,
      overdueCount: openTotals.overdueCount,
      paidAmount: toNumber(totals.paidAmount),
      pendingAmount: openTotals.pendingAmount,
      overdueAmount: openTotals.overdueAmount,
    },
    events: uniqueEvents.rows,
    dailyTotals: Array.isArray(base.dailyTotals)
      ? base.dailyTotals.map((item) => {
        const dropped = removedByDate[item.date];
        return {
          ...item,
          totalAmount: Math.max(0, toNumber(item.totalAmount) - (dropped?.amount ?? 0)),
          count: Math.max(0, toNumber(item.count) - (dropped ? dropped.pending + dropped.overdue : 0)),
          paidCount: toNumber(item.paidCount),
          pendingCount: Math.max(0, toNumber(item.pendingCount) - (dropped?.pending ?? 0)),
          overdueCount: Math.max(0, toNumber(item.overdueCount) - (dropped?.overdue ?? 0)),
        };
      })
      : [],
  };
}

export async function getMonthlyBilling(input: GetMonthlyBillingInput): Promise<MonthlyBillingResponse> {
  const params = new URLSearchParams({
    month: String(input.month),
    year: String(input.year),
  });

  if (input.sellerId) {
    params.set("sellerId", input.sellerId);
  }

  if (input.status) {
    params.set("status", input.status);
  }

  if (input.paymentTypes) {
    params.set("paymentTypes", input.paymentTypes);
  }

  const payload = await apiRequest<
    MonthlyBillingResponse | MonthlyResponseWrapper | Partial<MonthlyBillingResponse>
  >(
    CORE_API_URL,
    `${BILLING_CALENDAR_BASE_PATH}/monthly?${params.toString()}`,
  );

  return normalizeMonthlyBillingResponse(payload, input);
}

export async function updateSalePaymentStatus(
  input: UpdateSalePaymentStatusInput,
): Promise<UpdatedSalePayment> {
  const body: { status: SalePaymentStatusUpdate; paidAt?: string } = {
    status: input.status,
  };

  if (input.status === "PAID" && input.paidAt) {
    body.paidAt = input.paidAt;
  }

  const payload = await apiRequest<PaymentStatusResponseWrapper | { payment?: UpdatedSalePayment } | UpdatedSalePayment>(
    CORE_API_URL,
    `/sales/${encodeURIComponent(input.saleId)}/payments/${encodeURIComponent(input.paymentId)}`,
    {
      method: "PATCH",
      body,
    },
  );

  if (payload && typeof payload === "object") {
    if ("data" in payload && payload.data?.payment) {
      return payload.data.payment;
    }

    if ("payment" in payload && payload.payment) {
      return payload.payment;
    }

    if ("id" in payload && typeof payload.id === "string") {
      return payload;
    }
  }

  throw new Error("Resposta de atualizacao de pagamento fora do contrato esperado.");
}
