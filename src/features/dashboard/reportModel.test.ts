import { describe, expect, it } from "vitest";
import { normalizeDetailedReport, paymentsToCsv, sortPayments } from "./reportModel";

describe("detailed report", () => {
  it("keeps a duplicated pending installment out of the overdue total", () => {
    const report = normalizeDetailedReport({
      totals: {
        sold: 300,
        received: 100,
        pending: 100,
        overdue: 100,
        commissionPaid: 10,
        commissionPending: 20,
      },
      bySeller: [{ sellerId: "s1", sellerName: "Ana", sold: 300 }],
      byGateway: [{ gateway: "ASAAS", received: 100 }],
      byMonth: [{ month: "2026-12", sold: 300 }],
      payments: [
        {
          id: "late",
          clientName: "Cliente",
          saleId: "sale_1",
          installmentNumber: 2,
          amount: 100,
          dueDate: "2026-11-01",
          gateway: "ASAAS",
          status: "OVERDUE",
          commissionAmount: 10,
          commissionStatus: "PENDING",
        },
        {
          id: "open",
          clientName: "Cliente",
          saleId: "sale_1",
          installmentNumber: 2,
          amount: 100,
          dueDate: "2026-11-01",
          gateway: "ASAAS",
          status: "PENDING",
          commissionAmount: 10,
          commissionStatus: "PENDING",
        },
      ],
    });

    expect(report.payments).toHaveLength(1);
    expect(report.payments[0]?.id).toBe("open");
    expect(report.payments[0]?.status).toBe("Pendente");
    expect(report.totals.overdue).toBe(0);
    expect(report.totals.pending).toBe(100);
    expect(report.totals.sold).toBe(300);
    expect(report.bySeller[0]?.label).toBe("Ana");
  });

  it("sorts payments and exports them as CSV", () => {
    const report = normalizeDetailedReport({
      payments: [
        { id: "b", client: "Bruno", saleId: "sale_b", amount: 20, status: "PAID", commissionStatus: "PAID" },
        { id: "a", client: "Ana", saleId: "sale_a", amount: 50, status: "PENDING", commissionStatus: "PENDING" },
      ],
    });
    const sorted = sortPayments(report.payments, "clientName", "asc");
    expect(sorted.map((row) => row.clientName)).toEqual(["Ana", "Bruno"]);
    expect(paymentsToCsv(sorted)).toContain("Cliente;Venda;Parcela");
    expect(paymentsToCsv(sorted)).toContain("Ana;sale_a");
  });
});
