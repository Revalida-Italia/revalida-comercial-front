import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/http";
import { paySalePaymentCommission, unmarkSalePaymentCommission } from "@/services/saleCommissionApi";

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

describe("paySalePaymentCommission", () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it("patches the commission route with the paid date and unwraps the payment", async () => {
    const payment = { id: "pay/1", saleId: "sale 1", status: "PAID" };
    vi.mocked(apiRequest).mockResolvedValue({
      success: true,
      data: { payment },
    });

    const result = await paySalePaymentCommission("sale 1", "pay/1", "2026-12-09");

    expect(vi.mocked(apiRequest).mock.calls[0]?.slice(1)).toEqual([
      "/sales/sale%201/payments/pay%2F1/commission",
      {
        method: "PATCH",
        body: { paidAt: "2026-12-09" },
      },
    ]);
    expect(result).toEqual(payment);
  });

  it("posts the unmark route and unwraps the payment", async () => {
    const payment = { id: "pay_1", saleId: "sale_1", status: "PAID", commission: { status: "PENDING" } };
    vi.mocked(apiRequest).mockResolvedValue({ payment });

    const result = await unmarkSalePaymentCommission("sale_1", "pay_1");

    expect(vi.mocked(apiRequest).mock.calls[0]?.slice(1)).toEqual([
      "/sales/sale_1/payments/pay_1/commission/unmark",
      {
        method: "POST",
        body: {},
      },
    ]);
    expect(result).toEqual(payment);
  });

  it("rejects a payload without a payment", async () => {
    vi.mocked(apiRequest).mockResolvedValue({ success: true, data: {} });

    await expect(paySalePaymentCommission("sale_1", "pay_1", "2026-12-09")).rejects.toThrow(
      "Resposta de pagamento da comissão fora do contrato esperado.",
    );
  });
});
