import { describe, expect, it } from "vitest";
import { normalizeDetailedReport, paymentsToCsv, saleDisplayLabel, sortPayments } from "./reportModel";

const sellerId = "11111111-1111-4111-8111-111111111111";

function payment(overrides: Record<string, unknown>) {
  return {
    paymentId: "pay_1",
    sale: { id: "sale_1", sellerId, sellerName: "Ana" },
    client: { name: "Cliente" },
    installmentNumber: 2,
    amount: 100,
    dueDate: "2026-11-01",
    paidDate: null,
    gateway: "ASAAS",
    status: "PENDING",
    commissionStatus: "PENDING",
    ...overrides,
  };
}

describe("detailed report", () => {
  it("reads the sales report envelope and drops a duplicated pending installment", () => {
    const report = normalizeDetailedReport({
      success: true,
      data: {
        period: { from: "2026-11-01", to: "2026-12-09" },
        sellerId: null,
        totals: {
          sold: 300,
          received: 100,
          pending: 100,
          overdue: 100,
          commissionPaid: 10,
          commissionPending: 20,
        },
        bySeller: [{ sellerId, sellerName: "Ana", sold: 300, received: 100, pending: 100, overdue: 100, commissionPaid: 10, commissionPending: 20 }],
        byGateway: [{ gateway: "ASAAS", sold: 300, received: 100, pending: 100, overdue: 100, commissionPaid: 10, commissionPending: 20 }],
        byMonth: [{ month: "2026-11", sold: 300, received: 100, pending: 100, overdue: 100, commissionPaid: 10, commissionPending: 20 }],
        payments: [
          payment({ paymentId: "late", status: "OVERDUE" }),
          payment({ paymentId: "open", status: "PENDING" }),
        ],
      },
    });

    expect(report.payments).toHaveLength(1);
    expect(report.payments[0]?.id).toBe("open");
    expect(report.payments[0]?.status).toBe("Pendente");
    expect(report.payments[0]?.clientName).toBe("Cliente");
    expect(report.payments[0]?.saleLabel).toBe("—");
    expect(report.payments[0]?.saleLabel).not.toContain("Cliente");
    expect(report.payments[0]?.commission).toBe("Pendente");
    expect(report.totals.overdue).toBe(0);
    expect(report.totals.pending).toBe(100);
    expect(report.totals.sold).toBe(300);
    expect(report.bySeller[0]?.label).toBe("Ana");
    expect(report.byMonth[0]?.label).toBe("2026-11");
  });

  it("sorts payments and exports them as CSV", () => {
    const report = normalizeDetailedReport({
      success: true,
      data: {
        payments: [
          payment({
            paymentId: "b",
            sale: { id: "sale_b", sellerId, sellerName: "Bruno", soldAt: "2026-12-02" },
            client: { name: "Bruno" },
            amount: 20,
            status: "PAID",
            paidDate: "2026-12-02",
            commissionStatus: "PAID",
          }),
          payment({
            paymentId: "a",
            sale: { id: "sale_a", sellerId, sellerName: "Ana", soldAt: "2026-12-01" },
            client: { name: "Ana" },
            amount: 50,
            status: "PENDING",
            commissionStatus: "PENDING",
          }),
        ],
      },
    });
    const sorted = sortPayments(report.payments, "clientName", "asc");
    expect(sorted.map((row) => row.clientName)).toEqual(["Ana", "Bruno"]);
    expect(sorted[1]?.paidAt).toBe("2026-12-02");
    expect(paymentsToCsv(sorted)).toContain("Cliente;Venda;Parcela");
    expect(paymentsToCsv(sorted)).toContain("Ana;01/12/2026");
    expect(paymentsToCsv(sorted)).not.toContain("Ana ·");
    expect(paymentsToCsv(sorted)).not.toContain("sale_a");
    expect(paymentsToCsv(sorted)).toContain("Paga");
  });

  it("shows only the sale date in the Venda column", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    expect(saleDisplayLabel("2026-12-09")).toBe("09/12/2026");
    expect(saleDisplayLabel("2026-12-09T15:00:00.000Z")).toBe("09/12/2026");
    expect(saleDisplayLabel(undefined)).toBe("—");
    expect(saleDisplayLabel(id)).toBe("—");
    const report = normalizeDetailedReport({
      success: true,
      data: {
        payments: [payment({
          sale: { id, sellerId, sellerName: "Ana", soldAt: "2026-12-09" },
          client: { name: "Ana" },
        })],
      },
    });
    expect(report.payments[0]?.clientName).toBe("Ana");
    expect(report.payments[0]?.saleId).toBe(id);
    expect(report.payments[0]?.saleLabel).toBe("09/12/2026");
    expect(report.payments[0]?.saleLabel).not.toContain("Ana");
    expect(report.payments[0]?.saleLabel).not.toContain(id);
  });
});
