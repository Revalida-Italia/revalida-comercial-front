import { describe, expect, it } from "vitest";
import type { AsaasDuplicateCustomer } from "@/services/commercialApi";
import { asaasDuplicatesUnavailable, duplicateSaleIds } from "./asaasDuplicates";

function customer(saleId: string, duplicate: boolean): AsaasDuplicateCustomer {
  return {
    customerId: "cus_ana",
    studentName: "Ana Carolina",
    saleId,
    saleSubscriptionId: "pay_cobranca",
    duplicate,
    subscriptions: [{
      id: "sub_a",
      pointedBySale: false,
      value: 2000,
      nextDueDate: "2026-12-10",
      hasPaidCharge: true,
    }],
  };
}

describe("duplicateSaleIds", () => {
  it("keeps only sales marked duplicate, by sale id", () => {
    const ids = duplicateSaleIds([
      customer("sale_ana", true),
      customer("sale_ok", false),
    ]);

    expect([...ids]).toEqual(["sale_ana"]);
  });
});

describe("asaasDuplicatesUnavailable", () => {
  it("recognizes the two Asaas setup failures", () => {
    expect(asaasDuplicatesUnavailable({ status: 503, code: "ASAAS_NOT_CONFIGURED" })).toBe(true);
    expect(asaasDuplicatesUnavailable({ status: 503, message: "ASAAS_PRODUCTION_FORBIDDEN" })).toBe(true);
    expect(asaasDuplicatesUnavailable({ status: 500, code: "ASAAS_NOT_CONFIGURED" })).toBe(false);
  });
});
