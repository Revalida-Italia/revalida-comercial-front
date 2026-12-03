import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/http";
import { listAsaasDuplicates } from "@/services/commercialApi";

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

function customer(saleId: string, duplicate: boolean) {
  return {
    customerId: "cus_ana",
    studentName: "Ana Carolina",
    saleId,
    saleSubscriptionId: "pay_cobranca",
    duplicate,
    subscriptions: [{
      id: "sub_a",
      pointedBySale: false,
      value: 3319.44,
      nextDueDate: "2026-12-10",
      hasPaidCharge: true,
    }],
  };
}

function page(customers: ReturnType<typeof customer>[], total: number, pageNumber: number) {
  return {
    success: true,
    data: { page: pageNumber, pageSize: 10, total, customers },
  };
}

describe("listAsaasDuplicates", () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it("asks for the first page of ten", async () => {
    const row = customer("sale_ana", true);
    vi.mocked(apiRequest).mockResolvedValue(page([row], 1, 1));

    await expect(listAsaasDuplicates()).resolves.toEqual([row]);
    expect(vi.mocked(apiRequest).mock.calls[0]?.[1]).toBe("/sales/asaas-duplicates?page=1&pageSize=10");
  });

  it("walks the next page when the first page is full", async () => {
    const first = Array.from({ length: 10 }, (_, index) => customer(`sale_${index}`, false));
    const last = customer("sale_10", true);
    vi.mocked(apiRequest)
      .mockResolvedValueOnce(page(first, 11, 1))
      .mockResolvedValueOnce(page([last], 11, 2));

    const rows = await listAsaasDuplicates();

    expect(vi.mocked(apiRequest).mock.calls.map((call) => call[1])).toEqual([
      "/sales/asaas-duplicates?page=1&pageSize=10",
      "/sales/asaas-duplicates?page=2&pageSize=10",
    ]);
    expect(rows).toHaveLength(11);
    expect(rows.at(-1)?.saleId).toBe("sale_10");
  });
});
