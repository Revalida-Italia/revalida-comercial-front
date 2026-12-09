import { billingStatusLabel } from "@/features/billing-calendar/utils";
import { t } from "@/i18n";
import { commissionStatusLabel } from "@/features/sales/utils/commissionStatus";
import { dedupeInstallments, subtractRemovedInstallments } from "@/shared/utils/installmentDuplicates";
import { formatCurrency, formatDate } from "@/shared/utils/format";

export type ReportTotals = {
  sold: number;
  received: number;
  pending: number;
  overdue: number;
  commissionPaid: number;
  commissionPending: number;
};

export type ReportBreakdown = ReportTotals & {
  key: string;
  label: string;
};

export type ReportPayment = {
  id: string;
  clientName: string;
  saleLabel: string;
  installment: string;
  amount: number;
  dueDate: string;
  paidAt: string;
  gateway: string;
  status: string;
  commission: string;
  saleId: string;
  installmentNumber: number | null;
  commissionAmount: number;
  rawStatus: string;
};

export type DetailedReport = {
  currency: string;
  totals: ReportTotals;
  bySeller: ReportBreakdown[];
  byGateway: ReportBreakdown[];
  byMonth: ReportBreakdown[];
  payments: ReportPayment[];
};

export type PaymentSortKey =
  | "clientName"
  | "saleLabel"
  | "installment"
  | "amount"
  | "dueDate"
  | "paidAt"
  | "gateway"
  | "status"
  | "commission";

const EMPTY_TOTALS: ReportTotals = {
  sold: 0,
  received: 0,
  pending: 0,
  overdue: 0,
  commissionPaid: 0,
  commissionPending: 0,
};

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function num(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readTotals(source: Record<string, unknown> | null): ReportTotals {
  if (!source) return { ...EMPTY_TOTALS };
  return {
    sold: num(source.sold ?? source.vendido ?? source.totalSold),
    received: num(source.received ?? source.recebido ?? source.totalReceived),
    pending: num(source.pending ?? source.pendente ?? source.totalPending),
    overdue: num(source.overdue ?? source.emAtraso ?? source.totalOverdue),
    commissionPaid: num(source.commissionPaid ?? source.comissaoPaga ?? source.paidCommission),
    commissionPending: num(source.commissionPending ?? source.comissaoPendente ?? source.pendingCommission),
  };
}

function installmentNumberFrom(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) return value;
  const match = String(value ?? "").match(/^(\d+)/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return parsed > 0 ? parsed : null;
}

function readBreakdown(value: unknown, labelKeys: string[]): ReportBreakdown[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const record = asRecord(item);
    if (!record) return [];
    const label = labelKeys.map((key) => text(record[key])).find(Boolean) || "—";
    const key = text(record.id) || text(record.sellerId) || text(record.gateway) || text(record.month) || `${label}-${index}`;
    return [{ key, label, ...readTotals(record) }];
  });
}

function readClientName(record: Record<string, unknown>): string {
  const client = asRecord(record.client);
  const nested = client ? text(client.name) : "";
  if (nested) return nested;
  const flat = text(record.clientName)
    || (typeof record.client === "string" ? text(record.client) : "")
    || text(record.cliente);
  return flat || "—";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Client and sale date, the same way a sale card names a sale. Never the id. */
export function saleDisplayLabel(input: { clientName?: string | null; soldAt?: string | null }): string {
  const name = text(input.clientName);
  const client = name && name !== "—" && !UUID.test(name) ? name : "";
  const soldAt = text(input.soldAt).slice(0, 10);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(soldAt) ? formatDate(soldAt) : "";
  if (client && date && date !== "-") return `${client} · ${date}`;
  if (client) return client;
  if (date && date !== "-") return date;
  return t("sales.card.unknownClient");
}

function readSaleIdentity(record: Record<string, unknown>): { saleId: string; saleLabel: string } {
  const sale = asRecord(record.sale);
  const saleId = text(sale?.id) || text(record.saleId);
  const soldAt = text(sale?.soldAt) || text(record.soldAt) || text(record.saleDate);
  return {
    saleId,
    saleLabel: saleDisplayLabel({ clientName: readClientName(record), soldAt }),
  };
}

function readPayment(value: unknown, index: number): ReportPayment | null {
  const record = asRecord(value);
  if (!record) return null;
  const commissionRecord = asRecord(record.commission);
  const amount = num(record.amount ?? record.valor);
  const commissionAmount = num(
    record.commissionAmount
    ?? record.comissao
    ?? commissionRecord?.amount,
  );
  const rawStatus = text(record.status) || "PENDING";
  const commissionStatus = text(record.commissionStatus) || text(commissionRecord?.status);
  const installmentNumber = installmentNumberFrom(
    record.installmentNumber ?? record.installment ?? record.parcela,
  );
  const installment = text(record.installmentLabel)
    || (typeof record.parcela === "string" ? text(record.parcela) : "")
    || (installmentNumber ? String(installmentNumber) : "—");
  const dueDate = text(record.dueDate ?? record.vencimento).slice(0, 10);
  const paidAt = text(record.paidDate ?? record.paidAt ?? record.paymentDate ?? record.pagamento).slice(0, 10);
  const commissionLabel = commissionAmount > 0
    ? `${formatCurrency(commissionAmount)} · ${commissionStatusLabel(commissionStatus)}`
    : commissionStatusLabel(commissionStatus);
  const sale = readSaleIdentity(record);

  return {
    id: text(record.paymentId) || text(record.id) || `payment-${index}`,
    clientName: readClientName(record),
    saleLabel: sale.saleLabel,
    installment,
    amount,
    dueDate,
    paidAt,
    gateway: text(record.gateway) || "—",
    status: billingStatusLabel(rawStatus),
    commission: commissionLabel,
    saleId: sale.saleId,
    installmentNumber,
    commissionAmount,
    rawStatus,
  };
}

export function normalizeDetailedReport(payload: unknown): DetailedReport {
  const root = asRecord(payload);
  const data = asRecord(root?.data) ?? root;
  const totals = readTotals(asRecord(data?.totals) ?? data);
  const payments = (Array.isArray(data?.payments) ? data.payments : [])
    .map(readPayment)
    .filter((payment): payment is ReportPayment => Boolean(payment));
  const unique = dedupeInstallments(payments.map((payment) => ({
    id: payment.id,
    saleId: payment.saleId,
    gateway: payment.gateway,
    installmentNumber: payment.installmentNumber,
    dueDate: payment.dueDate,
    amount: payment.amount,
    status: payment.rawStatus,
    type: payment.installmentNumber ? "INSTALLMENT" : "",
  })));
  const keptIds = new Set(unique.rows.map((row) => row.id));
  const adjusted = subtractRemovedInstallments({
    pendingCount: 0,
    pendingAmount: totals.pending,
    overdueCount: 0,
    overdueAmount: totals.overdue,
  }, unique.removed);

  return {
    currency: text(data?.displayCurrency) || "BRL",
    totals: {
      ...totals,
      pending: adjusted.pendingAmount,
      overdue: adjusted.overdueAmount,
    },
    bySeller: readBreakdown(data?.bySeller, ["sellerName", "name", "label"]),
    byGateway: readBreakdown(data?.byGateway, ["gateway", "label", "name"]),
    byMonth: readBreakdown(data?.byMonth, ["month", "label", "period"]),
    payments: payments.filter((payment) => keptIds.has(payment.id)),
  };
}

export function sortPayments(
  rows: ReportPayment[],
  key: PaymentSortKey,
  direction: "asc" | "desc",
): ReportPayment[] {
  const factor = direction === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    if (key === "amount" || key === "commission") {
      const leftValue = key === "amount" ? left.amount : left.commissionAmount;
      const rightValue = key === "amount" ? right.amount : right.commissionAmount;
      return (leftValue - rightValue) * factor;
    }
    if (key === "installment") {
      return ((left.installmentNumber ?? 0) - (right.installmentNumber ?? 0)) * factor;
    }
    return left[key].localeCompare(right[key], "pt-BR") * factor;
  });
}

function csvCell(value: string | number): string {
  const textValue = String(value ?? "");
  if (/[";\n]/.test(textValue)) return `"${textValue.replace(/"/g, '""')}"`;
  return textValue;
}

export function paymentsToCsv(rows: ReportPayment[]): string {
  const header = ["Cliente", "Venda", "Parcela", "Valor", "Vencimento", "Pagamento", "Gateway", "Status", "Comissão"];
  const lines = rows.map((row) => [
    row.clientName,
    row.saleLabel,
    row.installment,
    row.amount.toFixed(2),
    row.dueDate ? formatDate(row.dueDate) : "",
    row.paidAt ? formatDate(row.paidAt) : "",
    row.gateway,
    row.status,
    row.commission,
  ].map(csvCell).join(";"));
  return `\uFEFF${[header.join(";"), ...lines].join("\n")}`;
}
