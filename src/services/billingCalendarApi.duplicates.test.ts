import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/http";
import { getMonthlyBilling } from "./billingCalendarApi";

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

describe("billing calendar duplicate installments", () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it("does not count a duplicated pending installment as overdue", async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      data: {
        month: 12,
        year: 2026,
        totalAmount: 200,
        totals: {
          paidCount: 0,
          pendingCount: 1,
          overdueCount: 1,
          paidAmount: 0,
          pendingAmount: 100,
          overdueAmount: 100,
        },
        events: [
          {
            instanceId: "late",
            paymentId: "pay_late",
            saleId: "sale_1",
            title: "Parcela",
            amount: 100,
            scheduledDate: "2026-12-01",
            status: "OVERDUE",
            type: "INSTALLMENT",
            gateway: "ASAAS",
            installmentNumber: 1,
          },
          {
            instanceId: "open",
            paymentId: "pay_open",
            saleId: "sale_1",
            title: "Parcela",
            amount: 100,
            scheduledDate: "2026-12-01",
            status: "PENDING",
            type: "INSTALLMENT",
            gateway: "ASAAS",
            installmentNumber: 1,
          },
        ],
        dailyTotals: [{
          date: "2026-12-01",
          totalAmount: 200,
          count: 2,
          pendingCount: 1,
          overdueCount: 1,
        }],
      },
    });

    const month = await getMonthlyBilling({ month: 12, year: 2026 });

    expect(month.events.map((event) => event.status)).toEqual(["PENDING"]);
    expect(month.totals.overdueCount).toBe(0);
    expect(month.totals.overdueAmount).toBe(0);
    expect(month.totals.pendingCount).toBe(1);
    expect(month.dailyTotals[0]?.overdueCount).toBe(0);
  });
});
