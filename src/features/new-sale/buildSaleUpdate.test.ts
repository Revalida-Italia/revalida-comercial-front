import { describe, expect, it } from "vitest";
import type { SalePayment, SaleRecord } from "@/services/commercialApi";
import { buildUpdateSalePayments } from "./buildSaleUpdate";
import { mapSaleToForm } from "./mapSaleToForm";

const stamp = "2026-10-14T00:00:00.000Z";

function payment(overrides: Partial<SalePayment> & Pick<SalePayment, "id" | "amount">): SalePayment {
  return {
    saleId: "sale-1",
    type: "SUBSCRIPTION",
    gateway: "ASAAS",
    status: "PENDING",
    billingType: "PIX",
    ciclo: "MONTHLY",
    totalInstallments: 18,
    dueDate: "2026-11-01",
    createdAt: stamp,
    updatedAt: stamp,
    ...overrides,
  };
}

function record(payments: SalePayment[]): SaleRecord {
  return {
    id: "sale-1",
    sellerId: "seller-1",
    currency: "BRL",
    status: "PENDING",
    asaasSubscriptionId: "sub_asaas_18",
    createdAt: stamp,
    updatedAt: stamp,
    clients: [],
    items: [],
    payments,
    commissions: [],
  };
}

describe("buildUpdateSalePayments", () => {
  it("keeps payment ids, the Asaas subscription and the installment amount", () => {
    const sale = record([
      payment({
        id: "pay-1",
        amount: "2000",
        installmentNumber: 1,
        status: "PAID",
        paymentDate: "2026-11-01",
        linkPagamento: "https://asaas.example/pay-1",
        cobrancaExternalId: "asaas_pay_1",
        commission: {
          id: "cm-1",
          saleId: "sale-1",
          paymentId: "pay-1",
          sellerId: "seller-1",
          amount: "180",
          status: "PAID",
          paidAt: "2026-11-08T00:00:00.000Z",
        },
      }),
      payment({
        id: "pay-2",
        amount: "2000",
        installmentNumber: 2,
        dueDate: "2026-12-01",
        status: "PENDING",
      }),
    ]);

    const form = mapSaleToForm(sale);
    expect(form.payments.map((item) => item.amount)).toEqual(["2000", "2000"]);

    const payload = buildUpdateSalePayments(form.payments, { saveExchange: false });

    expect(payload).toEqual([
      {
        id: "pay-1",
        type: "SUBSCRIPTION",
        gateway: "ASAAS",
        amount: 2000,
        dueDate: "2026-11-01",
        paymentDate: "2026-11-01",
        status: "PAID",
        billingType: "PIX",
        ciclo: "MONTHLY",
        installmentNumber: 1,
        linkPagamento: "https://asaas.example/pay-1",
        cobrancaExternalId: "asaas_pay_1",
        asaasSubscriptionId: "sub_asaas_18",
      },
      {
        id: "pay-2",
        type: "SUBSCRIPTION",
        gateway: "ASAAS",
        amount: 2000,
        dueDate: "2026-12-01",
        status: "PENDING",
        billingType: "PIX",
        ciclo: "MONTHLY",
        installmentNumber: 2,
        asaasSubscriptionId: "sub_asaas_18",
      },
    ]);
    expect(payload.every((item) => !("commission" in item))).toBe(true);
    expect(payload.every((item) => item.totalInstallments == null)).toBe(true);
    expect(payload.some((item) => item.status === "PENDING" && item.id === "pay-1")).toBe(false);
  });

  it("keeps a sale made of blocks as those blocks", () => {
    const sale = record([
      payment({
        id: "entry",
        type: "ENTRY",
        amount: "5083.34",
        totalInstallments: null,
        installmentNumber: null,
        ciclo: undefined,
        dueDate: "2026-01-05",
      }),
      payment({
        id: "block-6",
        type: "INSTALLMENT",
        amount: "3319.44",
        totalInstallments: 6,
        installmentNumber: null,
        ciclo: undefined,
        dueDate: "2026-02-05",
      }),
      payment({
        id: "block-9-a",
        type: "SUBSCRIPTION",
        amount: "2000",
        totalInstallments: 9,
        installmentNumber: null,
        dueDate: "2026-03-05",
      }),
      payment({
        id: "block-9-b",
        type: "SUBSCRIPTION",
        amount: "2000",
        totalInstallments: 9,
        installmentNumber: null,
        dueDate: "2026-04-05",
      }),
    ]);

    const form = mapSaleToForm(sale);
    const payload = buildUpdateSalePayments(form.payments, { saveExchange: false });

    expect(form.payments).toHaveLength(sale.payments.length);
    expect(payload.map((item) => item.id)).toEqual(sale.payments.map((item) => item.id));
    expect(payload.map((item) => item.amount)).toEqual([5083.34, 3319.44, 2000, 2000]);
    expect(payload.map((item) => item.totalInstallments)).toEqual([undefined, 6, 9, 9]);
  });

  it("saves issued charges one for one, without opening each block again", () => {
    const entry = payment({
      id: "entry",
      type: "ENTRY",
      amount: "5083.34",
      totalInstallments: null,
      installmentNumber: null,
      ciclo: undefined,
      dueDate: "2026-01-05",
    });
    const parcels = Array.from({ length: 6 }, (_, index) => payment({
      id: `parcel-${index + 1}`,
      type: "INSTALLMENT",
      amount: "3319.44",
      totalInstallments: 6,
      installmentNumber: index + 1,
      ciclo: undefined,
      dueDate: `2026-0${index + 2}-05`,
      status: index === 0 ? "PAID" : "PENDING",
    }));
    const block = (prefix: string) => Array.from({ length: 9 }, (_, index) => payment({
      id: `${prefix}-${index + 1}`,
      type: "SUBSCRIPTION",
      amount: "2000",
      totalInstallments: 9,
      installmentNumber: index + 1,
      dueDate: `2026-${String(index + 1).padStart(2, "0")}-10`,
      status: index === 0 ? "PAID" : "PENDING",
      ...(index === 0
        ? { linkPagamento: `https://asaas.example/${prefix}`, cobrancaExternalId: `asaas_${prefix}` }
        : {}),
    }));
    const loaded = [entry, ...parcels, ...block("block-a"), ...block("block-b")];
    const sale = record(loaded);

    const form = mapSaleToForm(sale);
    const payload = buildUpdateSalePayments(form.payments, { saveExchange: false });

    expect(form.payments).toHaveLength(loaded.length);
    expect(payload).toHaveLength(loaded.length);
    expect(payload.map((item) => item.id)).toEqual(loaded.map((item) => item.id));
    expect(payload.map((item) => item.amount)).toEqual(loaded.map((item) => Number(item.amount)));
    expect(payload.map((item) => item.installmentNumber ?? null)).toEqual(
      loaded.map((item) => item.installmentNumber ?? null),
    );
    expect(payload.filter((item) => item.installmentNumber).every((item) => item.totalInstallments == null)).toBe(true);
    expect(payload.some((item) => item.amount === 3319.44 * 6 || item.amount === 2000 * 9)).toBe(false);
    expect(payload.find((item) => item.id === "parcel-1")).toMatchObject({ status: "PAID", amount: 3319.44 });
    expect(payload.find((item) => item.id === "block-a-1")).toMatchObject({
      status: "PAID",
      amount: 2000,
      asaasSubscriptionId: "sub_asaas_18",
      linkPagamento: "https://asaas.example/block-a",
    });
    expect(payload.every((item) => !("commission" in item))).toBe(true);
  });
});
