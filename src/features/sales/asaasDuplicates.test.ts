import { describe, expect, it } from "vitest";
import type { AsaasDuplicateSubscription } from "@/services/commercialApi";
import { duplicateSaleIds } from "./asaasDuplicates";

const duplicate: AsaasDuplicateSubscription = {
  customerId: "cus_ana",
  studentName: "Ana Carolina",
  saleId: "sale_ana",
  subscriptionIds: ["sub_a", "sub_b"],
  linkedSubscriptionId: "sub_a",
  value: 2000,
  nextDueDate: "2026-12-10",
  hasPaidCharge: true,
};

describe("duplicateSaleIds", () => {
  it("marks the listed sale and any sale on the same subscriptions", () => {
    const ids = duplicateSaleIds(
      [
        { id: "sale_ana", asaasSubscriptionId: "sub_a" },
        { id: "sale_other", asaasSubscriptionId: "sub_b" },
        { id: "sale_ok", asaasSubscriptionId: "sub_ok" },
      ],
      [duplicate],
    );

    expect([...ids].sort()).toEqual(["sale_ana", "sale_other"]);
  });
});
