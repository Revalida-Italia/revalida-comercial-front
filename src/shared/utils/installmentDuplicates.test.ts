import { describe, expect, it } from "vitest";
import { dedupeInstallments, subtractRemovedInstallments, type InstallmentRow } from "./installmentDuplicates";

function row(partial: InstallmentRow): InstallmentRow {
  return {
    saleId: "sale_1",
    type: "INSTALLMENT",
    gateway: "ASAAS",
    installmentNumber: 2,
    dueDate: "2026-11-01",
    amount: 100,
    status: "PENDING",
    ...partial,
  };
}

describe("dedupeInstallments", () => {
  it("keeps one pending installment when the same charge is returned twice", () => {
    const result = dedupeInstallments([
      row({ id: "a", status: "PENDING" }),
      row({ id: "b", status: "PENDING" }),
    ]);

    expect(result.rows.map((item) => item.id)).toEqual(["a"]);
    expect(result.removed.map((item) => item.id)).toEqual(["b"]);
  });

  it("does not show a duplicated pending installment as overdue", () => {
    const result = dedupeInstallments([
      row({ id: "late", status: "OVERDUE" }),
      row({ id: "open", status: "PENDING" }),
    ]);

    expect(result.rows).toEqual([expect.objectContaining({ id: "open", status: "PENDING" })]);
    expect(result.removed.map((item) => item.id)).toEqual(["late"]);
    expect(subtractRemovedInstallments({
      pendingCount: 1,
      pendingAmount: 100,
      overdueCount: 1,
      overdueAmount: 100,
    }, result.removed)).toEqual({
      pendingCount: 1,
      pendingAmount: 100,
      overdueCount: 0,
      overdueAmount: 0,
    });
  });

  it("counts two overdue copies of the same installment once", () => {
    const result = dedupeInstallments([
      row({ id: "a", status: "OVERDUE" }),
      row({ id: "b", status: "OVERDUE" }),
    ]);

    expect(result.rows).toHaveLength(1);
    expect(subtractRemovedInstallments({
      pendingCount: 0,
      pendingAmount: 0,
      overdueCount: 2,
      overdueAmount: 200,
    }, result.removed).overdueAmount).toBe(100);
  });

  it("leaves distinct installments and cancelled rows in place", () => {
    const rows = [
      row({ id: "one", installmentNumber: 1 }),
      row({ id: "two", installmentNumber: 2 }),
      row({ id: "cancelled", status: "CANCELLED" }),
    ];

    expect(dedupeInstallments(rows).rows).toEqual(rows);
  });
});
