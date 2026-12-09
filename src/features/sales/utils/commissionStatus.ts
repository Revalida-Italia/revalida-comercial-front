import { friendlyApiErrorMessage } from "@/lib/apiErrorMessage";
import { formatDate } from "@/shared/utils/format";

export const SALE_API_ERROR_MESSAGES: Record<string, string> = {
  PAYMENT_NOT_PAID: "O pagamento ainda não está pago.",
  PAYMENT_DATE_IN_FUTURE: "A data não pode ser futura.",
  COMMISSION_PAID_DATE_REQUIRED: "Informe a data do pagamento.",
  COMMISSION_HOLD_PERIOD: "A comissão ainda está no período de carência.",
  COMMISSION_CANCELLED: "A comissão está cancelada.",
  SALE_ARCHIVED: "A venda está arquivada.",
  COMMISSION_ALREADY_PAID: "A comissão já está paga.",
  PAYMENT_CANCELLED: "O pagamento está cancelado.",
  COMMISSION_NOT_FOUND: "Comissão não encontrada.",
  PAYMENT_NOT_FOUND: "Pagamento não encontrado.",
  SALE_NOT_FOUND: "Venda não encontrada.",
  FORBIDDEN: "Você não pode alterar esta comissão.",
  INVALID_REPORT_PERIOD: "Informe o início e o fim do período.",
};

export const PAYMENT_REVERT_BLOCKED_MESSAGE =
  "Não é possível voltar para pendente: a comissão desta parcela já foi paga.";

const PAYMENT_REVERT_BLOCKED_CODES = new Set(["COMMISSION_ALREADY_PAID"]);

function readErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && code.trim()) return code.trim();
  }
  return "";
}

export function translateSaleApiError(error: unknown, fallback: string): string {
  const code = readErrorCode(error);
  const message = error instanceof Error ? error.message.trim() : "";
  if (code && SALE_API_ERROR_MESSAGES[code]) return SALE_API_ERROR_MESSAGES[code];
  if (SALE_API_ERROR_MESSAGES[message]) return SALE_API_ERROR_MESSAGES[message];

  if (!message || /^[A-Z0-9_]+$/.test(message)) {
    return fallback;
  }

  return friendlyApiErrorMessage(message, fallback);
}

export function translatePaymentStatusError(
  error: unknown,
  fallback: string,
  nextStatus?: string | null,
): string {
  const code = error instanceof Error ? error.message.trim() : "";
  if (String(nextStatus ?? "").toUpperCase() === "PENDING" && PAYMENT_REVERT_BLOCKED_CODES.has(code)) {
    return PAYMENT_REVERT_BLOCKED_MESSAGE;
  }

  return translateSaleApiError(error, fallback);
}

export type CommissionPayView = {
  status?: string | null;
  paidAt?: string | null;
  eligibleAt?: string | null;
  canPay?: boolean;
};

export function isCancelledStatus(status?: string | null): boolean {
  return String(status ?? "").toUpperCase() === "CANCELLED";
}

export function commissionStatusLabel(status?: string | null): string {
  const value = String(status ?? "").toUpperCase();
  if (value === "PAID") return "Paga";
  if (value === "CANCELLED") return "Cancelada";
  return "Pendente";
}

export function commissionStatusText(commission?: {
  status?: string | null;
  paidAt?: string | null;
} | null): string {
  const label = commissionStatusLabel(commission?.status);
  if (String(commission?.status ?? "").toUpperCase() === "PAID" && commission?.paidAt) {
    return `Paga em ${formatDate(commission.paidAt)}`;
  }

  return label;
}

export function commissionHoldLabel(eligibleAt?: string | null): string | null {
  if (!eligibleAt) return null;
  return `Disponível em ${formatDate(eligibleAt)}`;
}
