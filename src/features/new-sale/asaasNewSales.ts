import { useQuery } from "@tanstack/react-query";
import { getCommercialConfig } from "@/services/commercialApi";

/** Backend config key. Absent means "use the frontend flag", which defaults to off. */
export const ASAAS_NEW_SALES_FLAG = "ASAAS_NEW_SALES_ENABLED";

export const ASAAS_NEW_SALES_UNAVAILABLE_COPY = {
  pt: "Asaas indisponível para novas vendas",
  en: "Asaas is unavailable for new sales",
  es: "Asaas no está disponible para nuevas ventas",
  it: "Asaas non è disponibile per le nuove vendite",
} as const;

export type AsaasNewSalesLocale = keyof typeof ASAAS_NEW_SALES_UNAVAILABLE_COPY;

export function asaasNewSalesUnavailableMessage(locale: AsaasNewSalesLocale = "pt"): string {
  return ASAAS_NEW_SALES_UNAVAILABLE_COPY[locale];
}

type GatewayChoice = { gateway: string };

type AsaasPaymentChoice = {
  gateway: string;
  loadedGateway?: string;
};

function readBooleanFlag(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (value === 1) return true;
  if (value === 0) return false;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (normalized === "true" || normalized === "1") return true;
    if (normalized === "false" || normalized === "0" || normalized === "") return false;
  }
  return undefined;
}

function findConfigFlag(node: unknown, depth = 0): boolean | undefined {
  if (!node || typeof node !== "object" || Array.isArray(node) || depth > 5) return undefined;
  const record = node as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, ASAAS_NEW_SALES_FLAG)) {
    return readBooleanFlag(record[ASAAS_NEW_SALES_FLAG]) ?? false;
  }
  for (const value of Object.values(record)) {
    if (value && typeof value === "object") {
      const found = findConfigFlag(value, depth + 1);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

/** Config wins when the key is present. Otherwise only the env value `"true"` turns it on. */
export function readAsaasNewSalesEnabled(config: unknown, envValue?: string): boolean {
  const fromConfig = findConfigFlag(config);
  if (fromConfig !== undefined) return fromConfig;
  return readBooleanFlag(envValue) === true;
}

export function canAssignAsaasGateway(
  payment: AsaasPaymentChoice,
  nextGateway: string,
  asaasNewSalesEnabled: boolean,
): boolean {
  if (nextGateway !== "ASAAS" || asaasNewSalesEnabled) return true;
  return payment.gateway === "ASAAS" || payment.loadedGateway === "ASAAS";
}

/** A payment that was not loaded as Asaas cannot be saved as Asaas while the flag is off. */
export function introducesNewAsaas(payment: AsaasPaymentChoice, asaasNewSalesEnabled: boolean): boolean {
  if (asaasNewSalesEnabled || payment.gateway !== "ASAAS") return false;
  return payment.loadedGateway !== "ASAAS";
}

export function gatewayChoicesForPayment<T extends GatewayChoice>(
  fees: T[],
  payment: AsaasPaymentChoice,
  asaasNewSalesEnabled: boolean,
): T[] {
  if (canAssignAsaasGateway(payment, "ASAAS", asaasNewSalesEnabled)) return fees;
  return fees.filter((item) => item.gateway !== "ASAAS");
}

export function useAsaasNewSalesEnabled(): boolean {
  const configQuery = useQuery({
    queryKey: ["commercial-config"],
    queryFn: getCommercialConfig,
    staleTime: 5 * 60_000,
  });
  return readAsaasNewSalesEnabled(configQuery.data, import.meta.env.VITE_ASAAS_NEW_SALES_ENABLED);
}
