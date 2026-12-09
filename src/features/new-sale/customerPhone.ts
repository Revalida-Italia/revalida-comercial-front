import { formatPhone } from "@/features/contracts/contractFormModel";
import type { UpdateSaleClient } from "@/services/commercialApi";

const COMPLETE_BR_PHONE = /^\+55 \(\d{2}\) \d{4,5}-\d{4}$/;

export type SaleCustomerDraft = {
  name: string;
  document?: string;
  telefone: string;
  email?: string;
};

/** A filled phone is a complete Brazilian number or another country code. Empty is not valid here. */
export function isFilledPhoneValid(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  const formatted = formatPhone(trimmed);
  if (COMPLETE_BR_PHONE.test(formatted)) return true;

  const otherCountry = trimmed.startsWith("+") && !/^\+5(5|$)/.test(trimmed);
  if (!otherCountry) return false;

  const digits = formatted.replace(/\D/g, "").length;
  return formatted.startsWith("+") && digits >= 8 && digits <= 15;
}

export function clientsForSaleEdit(customers: SaleCustomerDraft[]):
  | { ok: true; clients: UpdateSaleClient[] }
  | { ok: false } {
  const named = customers.filter((customer) => customer.name.trim());
  if (named.length === 0) return { ok: false };
  if (named.some((customer) => customer.telefone.trim() && !isFilledPhoneValid(customer.telefone))) {
    return { ok: false };
  }

  return {
    ok: true,
    clients: named.map((customer) => ({
      nameCiphertext: customer.name.trim(),
      documentCiphertext: customer.document?.trim() || null,
      telefone: customer.telefone.trim() || null,
      ...(customer.email?.trim() ? { email: customer.email.trim() } : {}),
    })),
  };
}
