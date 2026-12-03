import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/http";
import { listAsaasDuplicates } from "@/services/commercialApi";

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

const duplicate = {
  customerId: "cus_ana",
  studentName: "Ana Carolina",
  saleId: "sale_ana",
  subscriptionIds: ["sub_a", "sub_b"],
  linkedSubscriptionId: "sub_a",
  value: 3319.44,
  nextDueDate: "2026-12-10",
  hasPaidCharge: true,
};

describe("listAsaasDuplicates", () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it("reads the duplicate list from the sales route", async () => {
    vi.mocked(apiRequest).mockResolvedValue({ data: [duplicate] });

    await expect(listAsaasDuplicates()).resolves.toEqual([duplicate]);
    expect(vi.mocked(apiRequest).mock.calls[0]?.[1]).toBe("/sales/asaas-duplicates");
  });

  it("reads a bare list", async () => {
    vi.mocked(apiRequest).mockResolvedValue([duplicate]);

    await expect(listAsaasDuplicates()).resolves.toEqual([duplicate]);
  });
});
