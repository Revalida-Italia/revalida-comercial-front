import type { CreateSaleCustomer } from "@/services/commercialApi";
import type { SalePaymentDraft } from "./types";

export const STEP_LABELS = ["Clientes", "Produto", "Pagamentos", "Resumo"];
export const MAX_INSTALLMENTS = 120;
export const APPMAX_MAX_INSTALLMENTS = 12;
export const APPMAX_INSTALLMENT_TERMS = `Links Appmax permitem parcelamento em até ${APPMAX_MAX_INSTALLMENTS}x sem juros.`;

export function installmentLimit(gateway: string) {
  return gateway === "APPMAX" ? APPMAX_MAX_INSTALLMENTS : MAX_INSTALLMENTS;
}

export function supportsPaymentType(gateway: string, type: string) {
  return gateway !== "APPMAX" || type === "FULL_PAYMENT" || type === "INSTALLMENT";
}

export const PAYMENT_TYPE_LABELS: Record<string, string> = {
  ENTRY: "Entrada",
  INSTALLMENT: "Parcelamento",
  SUBSCRIPTION: "Assinatura",
  FULL_PAYMENT: "À vista",
};

export function paymentTypeLabel(gateway: string, type: string) {
  return gateway === "APPMAX" && type === "FULL_PAYMENT" ? "Pix" : PAYMENT_TYPE_LABELS[type] ?? type;
}

export const BILLING_TYPE_OPTIONS = [
  { value: "PIX", label: "PIX" },
  { value: "BOLETO", label: "Boleto" },
  { value: "CREDIT_CARD", label: "Cartão de Crédito" },
] as const;

export const SUBSCRIPTION_CYCLE_OPTIONS = [
  { value: "WEEKLY", label: "Semanal" },
  { value: "BIWEEKLY", label: "Quinzenal" },
  { value: "MONTHLY", label: "Mensal" },
  { value: "QUARTERLY", label: "Trimestral" },
  { value: "SEMIANNUALLY", label: "Semestral" },
  { value: "YEARLY", label: "Anual" },
] as const;

export const DEFAULT_SUBSCRIPTION_CYCLE = "MONTHLY";

export const BILLING_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  BILLING_TYPE_OPTIONS.map((option) => [option.value, option.label]),
);

export const SUBSCRIPTION_CYCLE_LABELS: Record<string, string> = Object.fromEntries(
  SUBSCRIPTION_CYCLE_OPTIONS.map((option) => [option.value, option.label]),
);

export const EMPTY_CUSTOMER: CreateSaleCustomer = { name: "", document: "", telefone: "", email: "" };
export const EMPTY_PAYMENT: SalePaymentDraft = {
  gateway: "",
  paymentType: "",
  amount: "",
  inputCurrency: "BRL",
  totalInstallments: "1",
  dueDate: "",
  billingType: "",
  ciclo: DEFAULT_SUBSCRIPTION_CYCLE,
  paymentDate: "",
  status: "PENDING",
  notes: "",
  generatePaymentLink: false,
};

export const SALE_STATUS_OPTIONS = [
  { value: "PENDING", label: "Pendente" },
  { value: "CONCLUDED", label: "Concluída" },
  { value: "ARCHIVED", label: "Arquivada" },
] as const;

export const PAYMENT_STATUS_OPTIONS = [
  { value: "PENDING", label: "Pendente" },
  { value: "PAID", label: "Pago" },
] as const;
