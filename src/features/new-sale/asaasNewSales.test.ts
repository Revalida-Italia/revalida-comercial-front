import { describe, expect, it } from "vitest";
import {
  ASAAS_NEW_SALES_UNAVAILABLE_COPY,
  asaasNewSalesUnavailableMessage,
  canAssignAsaasGateway,
  gatewayChoicesForPayment,
  introducesNewAsaas,
  readAsaasNewSalesEnabled,
} from "./asaasNewSales";

const fees = [{ gateway: "WISE" }, { gateway: "ASAAS" }, { gateway: "STRIPE" }];

describe("Asaas on new sales", () => {
  it("keeps the short copy in Portuguese, English, Spanish and Italian", () => {
    expect(ASAAS_NEW_SALES_UNAVAILABLE_COPY).toEqual({
      pt: "Asaas indisponível para novas vendas",
      en: "Asaas is unavailable for new sales",
      es: "Asaas no está disponible para nuevas ventas",
      it: "Asaas non è disponibile per le nuove vendite",
    });
    expect(asaasNewSalesUnavailableMessage()).toBe(ASAAS_NEW_SALES_UNAVAILABLE_COPY.pt);
    expect(asaasNewSalesUnavailableMessage("it")).toBe(ASAAS_NEW_SALES_UNAVAILABLE_COPY.it);
  });

  it("reads the backend flag when it is present, and otherwise the frontend flag", () => {
    expect(readAsaasNewSalesEnabled(null, undefined)).toBe(false);
    expect(readAsaasNewSalesEnabled({}, "true")).toBe(true);
    expect(readAsaasNewSalesEnabled({}, "false")).toBe(false);
    expect(readAsaasNewSalesEnabled({ ASAAS_NEW_SALES_ENABLED: false }, "true")).toBe(false);
    expect(readAsaasNewSalesEnabled({ data: { ASAAS_NEW_SALES_ENABLED: "true" } }, "false")).toBe(true);
    expect(readAsaasNewSalesEnabled({ config: { ASAAS_NEW_SALES_ENABLED: 0 } }, "true")).toBe(false);
    expect(readAsaasNewSalesEnabled({ ASAAS_NEW_SALES_ENABLED: "nope" }, "true")).toBe(false);
  });

  it("hides Asaas on a new payment and keeps it on a payment that was already Asaas", () => {
    const fresh = { gateway: "" };
    const existing = { gateway: "ASAAS", loadedGateway: "ASAAS" };
    const switchedAway = { gateway: "WISE", loadedGateway: "ASAAS" };

    expect(gatewayChoicesForPayment(fees, fresh, false).map((item) => item.gateway)).toEqual(["WISE", "STRIPE"]);
    expect(gatewayChoicesForPayment(fees, existing, false).map((item) => item.gateway)).toEqual([
      "WISE",
      "ASAAS",
      "STRIPE",
    ]);
    expect(canAssignAsaasGateway(fresh, "ASAAS", false)).toBe(false);
    expect(canAssignAsaasGateway(existing, "ASAAS", false)).toBe(true);
    expect(canAssignAsaasGateway(switchedAway, "ASAAS", false)).toBe(true);
    expect(canAssignAsaasGateway(fresh, "ASAAS", true)).toBe(true);
    expect(introducesNewAsaas({ gateway: "ASAAS" }, false)).toBe(true);
    expect(introducesNewAsaas(existing, false)).toBe(false);
    expect(introducesNewAsaas({ gateway: "ASAAS", loadedGateway: "WISE" }, false)).toBe(true);
    expect(introducesNewAsaas({ gateway: "ASAAS" }, true)).toBe(false);
  });
});
