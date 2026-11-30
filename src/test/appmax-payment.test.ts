import { describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/http";
import { EMPTY_PAYMENT } from "@/features/new-sale/constants";
import { hasConfiguredPayment } from "@/features/new-sale/payment-draft";
import { getDefaultPaymentWithoutLink } from "@/features/sales/utils/paymentLink";
import { createAsaasPaymentLinkForSale, type SalePayment } from "@/services/commercialApi";

vi.mock("@/lib/http", () => ({ apiRequest: vi.fn() }));

describe("venda com checkout Appmax", () => {
  it("permite ao comprador escolher o meio no checkout, preservando a exigência do Asaas", () => {
    const draft = { ...EMPTY_PAYMENT, gateway: "APPMAX", paymentType: "FULL_PAYMENT", amount: "85.50", dueDate: "2026-12-10" };
    expect(hasConfiguredPayment(draft)).toBe(true);
    expect(hasConfiguredPayment({ ...draft, gateway: "ASAAS" })).toBe(false);
  });

  it("não converte pagamentos Appmax em cobranças Asaas, mesmo em vendas mistas", () => {
    const appmax: SalePayment = {
      gateway: "APPMAX", type: "FULL_PAYMENT", id: "a", saleId: "s", amount: "85.50",
      status: "PENDING", createdAt: "", updatedAt: "",
    };
    const asaas = { ...appmax, gateway: "ASAAS", id: "b" };
    expect(getDefaultPaymentWithoutLink([appmax, asaas])).toBe(asaas);
    expect(getDefaultPaymentWithoutLink([appmax, { ...asaas, linkPagamento: "https://example.org/b" }])).toBeUndefined();
  });

  it("bloqueia a emissão Asaas quando a consulta atualizada identifica Appmax", async () => {
    vi.mocked(apiRequest).mockResolvedValueOnce({ id: "s", payments: [{ id: "a", gateway: "APPMAX" }] });
    await expect(createAsaasPaymentLinkForSale("s", "a", {
      type: "FULL_PAYMENT", amount: 85.5, dueDate: "2026-12-10", billingType: "PIX",
      client: { nome: "Teste", cpf: "", telefone: "" },
    })).rejects.toThrow("Gere o link Appmax");
    expect(apiRequest).toHaveBeenCalledTimes(1);
    expect(vi.mocked(apiRequest).mock.calls[0].slice(1)).toEqual(["/sales/s"]);
  });
});
