import { apiRequest } from "@/lib/http";
import type { DisplayCurrency, ExchangeRates } from "@/services/exchangeRatesApi";
import type { CheckoutCurrency } from "@/shared/utils/stripeCheckout";
import { readStripePaymentMethod, type StripePaymentMethod } from "@/features/sales/utils/stripePaymentMethod";
import { reportPeriodQuery } from "@/features/dashboard/period";
import { dedupeInstallments } from "@/shared/utils/installmentDuplicates";
import { createCobranca } from "@/services/chargesApi";
import { createAssinatura } from "@/services/subscriptionsApi";

const CORE_API_URL = import.meta.env.VITE_CORE_API_URL as string;

export interface GatewayPaymentOption {
  paymentType: string;
  feeRate: string | number;
  isActive?: boolean;
}

export interface GatewayFees {
  gateway: string;
  paymentOptions: GatewayPaymentOption[];
}

export interface SaleClient {
  id: string;
  saleId: string;
  nameCiphertext: string;
  documentCiphertext?: string | null;
  telefone?: string | null;
  /** Present on some sale responses instead of `telefone`. */
  phone?: string | null;
  email?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  id: string;
  saleId: string;
  /** Generic product kept for sales made before courses. */
  productId?: string | null;
  releaseDate?: string | null;
  notes?: string | null;
  kind?: "course" | "module" | null;
  courseId?: string | null;
  moduleId?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  /** Frozen on the sale. A module line uses both; a whole course leaves `moduleName` empty. */
  courseName?: string | null;
  moduleName?: string | null;
  /** Courses inside a module, as returned on GET /sales/:id. Empty when the catalog did not load. */
  courseIds?: string[] | null;
  /** Older payloads. The sale response uses `courseName` and `moduleName`. */
  name?: string | null;
  createdAt: string;
  updatedAt: string;
  product?: {
    id: string;
    name: string;
    description?: string | null;
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
  };
}

export type CommissionStatus = "PENDING" | "PAID" | "CANCELLED";

export interface SalePaymentCommission {
  id: string;
  saleId: string;
  paymentId: string;
  sellerId: string;
  amount: string | number;
  dueDate?: string | null;
  status: CommissionStatus | string;
  calculatedAt?: string;
  paidAt?: string | null;
  paidByUserId?: string | null;
  /** paymentDate + 7 dias, ou null quando o pagamento ainda não foi pago. */
  eligibleAt?: string | null;
  canPay?: boolean;
  payment?: {
    type?: string;
  };
}

export interface SalePayment {
  id: string;
  saleId: string;
  gatewayFeeId?: string | null;
  type: string;
  gateway: string;
  amount: string | number;
  dueDate?: string | null;
  paymentDate?: string | null;
  status: string;
  installmentNumber?: number | null;
  totalInstallments?: number | null;
  gatewayFeeRateSnapshot?: string | number | null;
  notes?: string | null;
  linkPagamento?: string | null;
  currency?: CheckoutCurrency | string | null;
  /** Amount as entered, in the sale's originalCurrency. `amount` stays in reais. */
  originalAmount?: string | number | null;
  stripeCheckoutSessionId?: string | null;
  stripePaymentMethod?: StripePaymentMethod | null;
  cobrancaExternalId?: string | null;
  billingType?: BillingType | string | null;
  ciclo?: SubscriptionCycle | string | null;
  createdAt: string;
  updatedAt: string;
  commission?: SalePaymentCommission;
  gatewayFee?: {
    id: string;
    gateway: string;
    paymentType: string;
    feeRate: string | number;
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
  };
}

export interface SaleFinancialSummary {
  grossContractValue: number;
  totalGatewayFees: number;
  totalCommission: number;
  netContractValue: number;
  payments: {
    total: number;
    paid: number;
    pending: number;
    subscriptionTotal: number;
    subscriptionPaid: number;
    subscriptionPending: number;
    installmentTotal?: number;
    installmentPaid?: number;
    installmentPending?: number;
  };
  month: {
    grossPayments: number;
    gatewayFees: number;
    commission: number;
    netReceived: number;
    eligiblePayments: number;
  };
}

export type SaleChannel = "SELLER" | "SELF_SERVICE";

export interface SaleRecord {
  id: string;
  sellerId: string | null;
  /**
   * Origem da venda. O comercial-back envia `origin` (`SELLER` | `SELF_SERVICE`)
   * na listagem e no detalhe. `channel` cobre respostas antigas.
   */
  origin?: SaleChannel | string | null;
  /** SELLER (padrão) ou SELF_SERVICE quando a venda não tem vendedor. */
  channel?: SaleChannel | string | null;
  currency: string;
  /** Moeda digitada na venda quando houve FX (null = histórico sem classificação). */
  originalCurrency?: DisplayCurrency | string | null;
  contractValue?: string | number;
  /** Snapshot: BRL por 1 USD no momento da criação da venda. */
  usdRateBrl?: string | number | null;
  /** Snapshot: BRL por 1 EUR no momento da criação da venda. */
  eurRateBrl?: string | number | null;
  exchangeRateDate?: string | null;
  exchangeRateSource?: string | null;
  status: string;
  /** `legacy` keeps generic products. `courses` is a sale of published courses. */
  accessMode?: "legacy" | "courses" | null;
  translationIncluded?: boolean | null;
  apostilleIncluded?: boolean | null;
  postalExpensesIncluded?: boolean | null;
  decreeIncluded?: boolean | null;
  /** Some responses nest the four flags. Columns on the sale are the usual shape. */
  services?: {
    translationIncluded?: boolean | null;
    apostilleIncluded?: boolean | null;
    postalExpensesIncluded?: boolean | null;
    decreeIncluded?: boolean | null;
  } | null;
  soldAt?: string | null;
  asaasSubscriptionId?: string | null;
  hotmartCheckoutLink?: string | null;
  createdAt: string;
  updatedAt: string;
  seller?: {
    id?: string;
    externalId?: string;
    name?: string | null;
    email?: string;
    role?: string;
    careerPlan?: {
      id?: string;
      name?: string;
      individualCommissionRate?: string | number;
    };
  } | null;
  clients: SaleClient[];
  items: SaleItem[];
  payments: SalePayment[];
  commissions: SalePaymentCommission[];
  financialSummary?: SaleFinancialSummary;
}

export interface SalesSummary {
  totalSales: number;
  totalAmount: number;
  grossPaymentsThisMonth?: number;
  totalGatewayFeesThisMonth?: number;
  netReceivedThisMonth?: number;
  cashManualInThisMonth?: number;
  cashRefundThisMonth?: number;
  comission?: number;
  comissionFuture?: number;
  commission?: number;
  commissionFuture?: number;
  totalFixedCostsThisMonth?: number;
  netMarginThisMonth?: number;
  netMarginPercent?: number;
  displayCurrency?: DisplayCurrency;
  rates?: ExchangeRates;
  rateDate?: string;
  ratesStale?: boolean;
}

export interface SalesListResponse {
  sales: SaleRecord[];
  summary: SalesSummary;
}

/** UI-facing customer type used for form state. */
export interface CreateSaleCustomer {
  name: string;
  document?: string;
  telefone: string;
  email?: string;
}

/** API-facing client type as required by the backend schema. */
export interface CreateSaleClient {
  nameCiphertext: string;
  documentCiphertext: string;
  telefone: string;
  email?: string;
}

export type CreateSaleItem =
  | {
    productId: string;
    releaseDate: string;
    notes?: string;
  }
  | {
    kind: "course";
    courseId: string;
    startsAt: string;
    endsAt: string;
  }
  | {
    kind: "module";
    moduleId: string;
    /** Set when this API still stores the module under one course. */
    courseId?: string;
    startsAt: string;
    endsAt: string;
  };

export type BillingType = "PIX" | "BOLETO" | "CREDIT_CARD" | "UNDEFINED";

export type SubscriptionCycle =
  | "WEEKLY"
  | "BIWEEKLY"
  | "MONTHLY"
  | "QUARTERLY"
  | "SEMIANNUALLY"
  | "YEARLY";

export interface CreateSalePayment {
  /** Amount as entered, in the sale's originalCurrency (EUR/USD); `amount` is in reais. */
  originalAmount?: number;
  gateway: string;
  type: string;
  amount: number;
  totalInstallments?: number;
  dueDate?: string;
  billingType?: BillingType;
  ciclo?: SubscriptionCycle;
  paymentDate?: string;
  status?: string;
  installmentNumber?: number;
  notes?: string;
}

export interface CreateSaleInput {
  sellerId?: string;
  currency?: string;
  /** true só quando algum pagamento foi informado em moeda ≠ BRL */
  saveExchange?: boolean;
  /** Moeda digitada (USD/EUR) quando saveExchange */
  originalCurrency?: DisplayCurrency;
  status?: string;
  /** Data da venda (YYYY-MM-DD). O formulário sempre envia. */
  soldAt?: string;
  clients: CreateSaleClient[];
  items: CreateSaleItem[];
  payments: CreateSalePayment[];
  translationIncluded?: boolean;
  apostilleIncluded?: boolean;
  postalExpensesIncluded?: boolean;
  decreeIncluded?: boolean;
}

export type SaleStatus = "PENDING" | "CONCLUDED" | "ARCHIVED";

export type PaymentStatus = "PENDING" | "PAID" | "CANCELLED" | string;

export interface UpdateSaleClient {
  nameCiphertext: string;
  documentCiphertext?: string | null;
  telefone?: string | null;
  email?: string;
}

export type UpdateSaleItem = CreateSaleItem;

export interface UpdateSalePayment {
  /** Amount as entered, in the sale's originalCurrency (EUR/USD); `amount` is in reais. */
  originalAmount?: number;
  id?: string;
  type: string;
  gateway: string;
  amount: number;
  dueDate?: string;
  paymentDate?: string;
  status?: PaymentStatus;
  installmentNumber?: number;
  totalInstallments?: number;
  notes?: string;
  billingType?: BillingType;
  ciclo?: SubscriptionCycle;
  linkPagamento?: string;
  cobrancaExternalId?: string;
  /** Existing Asaas subscription. Sending it keeps the same subscription on save. */
  asaasSubscriptionId?: string;
}

export interface UpdateSaleInput {
  status?: SaleStatus;
  soldAt?: string;
  sellerId?: string;
  /** true só quando algum pagamento foi informado em moeda ≠ BRL */
  saveExchange?: boolean;
  originalCurrency?: DisplayCurrency;
  /** Existing Asaas subscription of this sale. */
  asaasSubscriptionId?: string;
  clients?: UpdateSaleClient[];
  items?: UpdateSaleItem[];
  payments?: UpdateSalePayment[];
  translationIncluded?: boolean;
  apostilleIncluded?: boolean;
  postalExpensesIncluded?: boolean;
  decreeIncluded?: boolean;
}

interface ListWrapper<T> {
  data?: T[];
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
}

function unwrapArray<T>(payload: T[] | ListWrapper<T>): T[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  return payload.data ?? [];
}

type ListGatewayFeesOptions = {
  includeInactive?: boolean;
};

export async function listGatewayFees(options?: ListGatewayFeesOptions): Promise<GatewayFees[]> {
  const includeInactive = options?.includeInactive ? "?includeInactive=true" : "";
  const payload = await apiRequest<GatewayFees[] | ListWrapper<GatewayFees>>(
    CORE_API_URL,
    `/payment-gateways/fees${includeInactive}`,
  );
  return unwrapArray(payload);
}

/** App config. Missing route or a body without the flag is treated as "not set". */
export async function getCommercialConfig(): Promise<unknown | null> {
  try {
    return await apiRequest<unknown>(CORE_API_URL, "/config");
  } catch {
    return null;
  }
}

export async function updateGatewayFees(input: GatewayFees[]): Promise<void> {
  await apiRequest<void>(CORE_API_URL, "/payment-gateways/fees", {
    method: "PUT",
    body: input,
  });
}

export type ExchangeScope = "all" | "with_fx" | "without_fx";

export interface ListSalesOptions {
  searchTerm?: string;
  gateway?: string;
  status?: SaleStatus | string;
  displayCurrency?: DisplayCurrency;
  exchangeScope?: ExchangeScope;
  originalCurrency?: DisplayCurrency;
  sellerId?: string;
  from?: string;
  to?: string;
  signal?: AbortSignal;
}

export type ArchiveSaleResult = {
  sale: SaleRecord;
  alreadyArchived: boolean;
  subscriptionCancelled: boolean;
  alreadyCancelled: boolean;
  remoteInstallmentsNotCancelled: boolean;
};

export type DeleteSaleResult = {
  deleted: boolean;
  commissionsRemoved: number;
  subscriptionCancelled: boolean;
  alreadyCancelled: boolean;
  remoteInstallmentsNotCancelled: boolean;
};

export type PaymentGateway = "NUBANK" | "HOTMART" | "PAYPAL" | "ASAAS" | "WISE" | "STRIPE" | "APPMAX";

export interface SalesDashboardRequest {
  sellerId?: string;
  gateway?: PaymentGateway;
  status?: string;
  searchTerm?: string;
  displayCurrency?: DisplayCurrency;
  exchangeScope?: ExchangeScope;
  originalCurrency?: DisplayCurrency;
  from?: string;
  to?: string;
  signal?: AbortSignal;
}

export interface SalesDashboardPeriod {
  period: string;
  /** Quantidade de clientes nas vendas do mês (não o número de vendas). */
  totalSales: number;
  totalSalesAmount: number;
  totalComission: number;
  /** Pagamentos elegíveis do período (assinaturas só se pagas). */
  grossPayments?: number;
  /** Bruto − taxa gateway − comissão. */
  netReceived?: number;
  /** Custos fixos do calendário no período (ADMIN / FIXED_COSTS_MANAGER). */
  fixedCosts?: number;
  careerPlanInPeriod: string | null;
  starsInPeriod: number;
  minimumMonthlySales: number;
}

export interface SalesDashboardCareerPlanSummary {
  minimumMonthlySales: number;
  monthlyGoalSales: number;
}

export interface SalesDashboardSummary {
  careerPlan: SalesDashboardCareerPlanSummary;
  displayCurrency?: DisplayCurrency;
  rates?: ExchangeRates;
  rateDate?: string;
  ratesStale?: boolean;
}

export interface SalesDashboardResponse {
  periods: SalesDashboardPeriod[];
  summary: SalesDashboardSummary;
}

interface SalesDashboardEnvelope {
  success: boolean;
  data: {
    summary: SalesDashboardSummary;
    data: SalesDashboardPeriod[];
  };
}

function normalizeSalePayment(payment: SalePayment): SalePayment {
  return {
    ...payment,
    stripePaymentMethod: readStripePaymentMethod(payment.stripePaymentMethod),
  };
}

function serviceFlag(
  sale: SaleRecord,
  key: "translationIncluded" | "apostilleIncluded" | "postalExpensesIncluded" | "decreeIncluded",
): boolean {
  return sale.services?.[key] === true || sale[key] === true;
}

function normalizeSaleRecord(sale: SaleRecord): SaleRecord {
  const normalizedPayments = (Array.isArray(sale.payments) ? sale.payments : []).map(normalizeSalePayment);
  const { rows: payments, removed } = dedupeInstallments(normalizedPayments);
  const removedIds = new Set(removed.map((payment) => payment.id).filter((id): id is string => Boolean(id)));
  const commissionsFromPayments = payments
    .map((payment) => payment.commission)
    .filter((commission): commission is SalePaymentCommission => Boolean(commission));
  const listedCommissions = Array.isArray(sale.commissions) && sale.commissions.length > 0
    ? sale.commissions
    : commissionsFromPayments;

  return {
    ...sale,
    clients: Array.isArray(sale.clients) ? sale.clients : [],
    items: Array.isArray(sale.items) ? sale.items : [],
    payments,
    translationIncluded: serviceFlag(sale, "translationIncluded"),
    apostilleIncluded: serviceFlag(sale, "apostilleIncluded"),
    postalExpensesIncluded: serviceFlag(sale, "postalExpensesIncluded"),
    decreeIncluded: serviceFlag(sale, "decreeIncluded"),
    commissions: listedCommissions.filter((commission) => !removedIds.has(commission.paymentId)),
  };
}

function normalizeSalesListResponse(response: SalesListResponse): SalesListResponse {
  return {
    ...response,
    sales: (response.sales ?? []).map(normalizeSaleRecord),
  };
}

interface SaleByIdEnvelope {
  success?: boolean;
  data?: {
    sale?: SaleRecord;
  } & Partial<SaleRecord>;
}

export async function listSales(options?: ListSalesOptions): Promise<SalesListResponse> {
  const params = new URLSearchParams();
  if (options?.searchTerm) params.set("searchTerm", options.searchTerm);
  if (options?.gateway) params.set("gateway", options.gateway);
  if (options?.status) params.set("status", options.status);
  if (options?.displayCurrency) params.set("displayCurrency", options.displayCurrency);
  if (options?.exchangeScope && options.exchangeScope !== "all") {
    params.set("exchangeScope", options.exchangeScope);
  }
  if (options?.originalCurrency) params.set("originalCurrency", options.originalCurrency);
  if (options?.sellerId) params.set("sellerId", options.sellerId);
  const period = reportPeriodQuery(options?.from, options?.to);
  if (period) {
    params.set("from", period.from);
    params.set("to", period.to);
  }

  const queryString = params.toString();
  const url = `/sales${queryString ? `?${queryString}` : ""}`;

  const payload = await apiRequest<ApiEnvelope<SalesListResponse> | SalesListResponse>(CORE_API_URL, url, {
    signal: options?.signal,
  });

  if ("sales" in payload && Array.isArray(payload.sales)) {
    return normalizeSalesListResponse(payload);
  }

  if ("data" in payload && payload.data) {
    return normalizeSalesListResponse(payload.data);
  }

  throw new Error("Resposta de /sales fora do contrato esperado.");
}

export interface AsaasDuplicateSubscriptionItem {
  id: string;
  pointedBySale: boolean;
  value: number;
  nextDueDate: string | null;
  hasPaidCharge: boolean;
}

export interface AsaasDuplicateCustomer {
  customerId: string | null;
  studentName: string;
  saleId: string;
  saleSubscriptionId: string | null;
  duplicate: boolean;
  subscriptions: AsaasDuplicateSubscriptionItem[];
}

const ASAAS_DUPLICATES_PAGE_SIZE = 10;

function textOrEmpty(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readSubscription(row: unknown): AsaasDuplicateSubscriptionItem | null {
  if (!row || typeof row !== "object") return null;
  const record = row as Record<string, unknown>;
  const id = textOrEmpty(record.id);
  if (!id) return null;
  const amount = Number(record.value);
  return {
    id,
    pointedBySale: record.pointedBySale === true,
    value: Number.isFinite(amount) ? amount : 0,
    nextDueDate: textOrEmpty(record.nextDueDate) || null,
    hasPaidCharge: record.hasPaidCharge === true,
  };
}

function readCustomer(row: unknown): AsaasDuplicateCustomer | null {
  if (!row || typeof row !== "object") return null;
  const record = row as Record<string, unknown>;
  const saleId = textOrEmpty(record.saleId);
  if (!saleId) return null;
  const subscriptions = Array.isArray(record.subscriptions)
    ? record.subscriptions
      .map(readSubscription)
      .filter((item): item is AsaasDuplicateSubscriptionItem => item !== null)
    : [];
  return {
    customerId: textOrEmpty(record.customerId) || null,
    studentName: textOrEmpty(record.studentName),
    saleId,
    saleSubscriptionId: textOrEmpty(record.saleSubscriptionId) || null,
    duplicate: record.duplicate === true,
    subscriptions,
  };
}

function readDuplicatesPage(payload: unknown): { customers: AsaasDuplicateCustomer[]; total: number } | null {
  if (!payload || typeof payload !== "object") return null;
  const data = (payload as { data?: unknown }).data;
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const body = data as { customers?: unknown; total?: unknown };
  if (!Array.isArray(body.customers)) return null;
  const total = Number(body.total);
  return {
    customers: body.customers
      .map(readCustomer)
      .filter((item): item is AsaasDuplicateCustomer => item !== null),
    total: Number.isFinite(total) && total >= 0 ? total : body.customers.length,
  };
}

export async function listAsaasDuplicates(): Promise<AsaasDuplicateCustomer[]> {
  const collected: AsaasDuplicateCustomer[] = [];
  let total = Number.POSITIVE_INFINITY;

  for (let page = 1; collected.length < total && page <= 100; page += 1) {
    const payload = await apiRequest<unknown>(
      CORE_API_URL,
      `/sales/asaas-duplicates?page=${page}&pageSize=${ASAAS_DUPLICATES_PAGE_SIZE}`,
    );
    const parsed = readDuplicatesPage(payload);
    if (!parsed) {
      throw new Error("Não foi possível ler as assinaturas duplicadas.");
    }
    collected.push(...parsed.customers);
    total = parsed.total;
    if (parsed.customers.length < ASAAS_DUPLICATES_PAGE_SIZE) break;
  }

  return collected;
}

export async function createSale(input: CreateSaleInput): Promise<SaleRecord> {
  const payload = await apiRequest<SaleByIdEnvelope | ApiEnvelope<SaleRecord> | SaleRecord>(
    CORE_API_URL,
    "/sales",
    {
      method: "POST",
      body: input,
    },
  );

  return unwrapSale(payload);
}

function unwrapSale(payload: SaleByIdEnvelope | ApiEnvelope<SaleRecord> | SaleRecord): SaleRecord {
  if ("id" in payload && typeof payload.id === "string") {
    return normalizeSaleRecord(payload);
  }

  if ("data" in payload && payload.data) {
    const data = payload.data;

    if ("sale" in data && data.sale && typeof data.sale.id === "string") {
      return normalizeSaleRecord(data.sale);
    }

    if ("id" in data && typeof data.id === "string") {
      return normalizeSaleRecord(data as SaleRecord);
    }
  }

  throw new Error("Resposta de /sales/:id fora do contrato esperado.");
}

export async function createAppmaxPaymentLink(saleId: string, paymentId: string) {
  const response = await apiRequest<{ data: { checkoutUrl: string } }>(
    CORE_API_URL,
    `/sales/${encodeURIComponent(saleId)}/payments/${encodeURIComponent(paymentId)}/appmax-link`,
    { method: "POST" },
  );
  return response.data.checkoutUrl;
}

export async function getSaleById(id: string): Promise<SaleRecord> {
  const payload = await apiRequest<SaleByIdEnvelope | ApiEnvelope<SaleRecord> | SaleRecord>(
    CORE_API_URL,
    `/sales/${encodeURIComponent(id)}`,
  );
  return unwrapSale(payload);
}

export async function updateSale(id: string, input: UpdateSaleInput): Promise<void> {
  await apiRequest<void>(CORE_API_URL, `/sales/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

function unwrapEnvelopeData<T>(payload: ApiEnvelope<T> | T): T {
  if (payload && typeof payload === "object" && "data" in payload && (payload as ApiEnvelope<T>).data !== undefined) {
    return (payload as ApiEnvelope<T>).data as T;
  }

  return payload as T;
}

export async function archiveSale(id: string): Promise<ArchiveSaleResult> {
  const payload = await apiRequest<ApiEnvelope<ArchiveSaleResult> | ArchiveSaleResult>(
    CORE_API_URL,
    `/sales/${encodeURIComponent(id)}/arquivar`,
    { method: "POST" },
  );

  const data = unwrapEnvelopeData(payload);
  return {
    ...data,
    sale: normalizeSaleRecord(data.sale),
  };
}

export async function deleteSale(id: string): Promise<DeleteSaleResult> {
  const payload = await apiRequest<ApiEnvelope<DeleteSaleResult> | DeleteSaleResult>(
    CORE_API_URL,
    `/sales/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );

  return unwrapEnvelopeData(payload);
}

export type AsaasPaymentLinkClientInput = {
  nome: string;
  cpf: string;
  telefone: string;
  email?: string;
};

export type AsaasPaymentLinkInput = {
  type: string;
  amount: number;
  billingType: BillingType;
  dueDate: string;
  totalInstallments?: number;
  ciclo?: SubscriptionCycle;
  client: AsaasPaymentLinkClientInput;
};

function buildAsaasPaymentUpdate(
  payment: SalePayment,
  input: AsaasPaymentLinkInput,
  linkPagamento?: string,
): UpdateSalePayment {
  return {
    id: payment.id,
    type: input.type,
    gateway: "ASAAS",
    amount: input.amount,
    dueDate: input.dueDate,
    paymentDate: payment.paymentDate?.slice(0, 10) || undefined,
    status: payment.status,
    ...(payment.notes ? { notes: payment.notes } : {}),
    billingType: input.billingType,
    ...(input.ciclo ? { ciclo: input.ciclo } : {}),
    ...(input.totalInstallments ? { totalInstallments: input.totalInstallments } : {}),
    ...(payment.installmentNumber ? { installmentNumber: payment.installmentNumber } : {}),
    ...(linkPagamento ? { linkPagamento } : {}),
  };
}

function validatePaymentLinkClient(input: AsaasPaymentLinkInput) {
  const nome = input.client.nome.trim();
  const cpf = input.client.cpf.trim();
  const telefone = input.client.telefone.trim();

  if (!nome) {
    throw new Error("Informe o nome do cliente.");
  }

  if (!cpf) {
    throw new Error("Informe o CPF do cliente.");
  }

  if (!telefone) {
    throw new Error("Informe o telefone do cliente.");
  }

  return { nome, cpf, telefone };
}

function getPaymentDescription(sale: SaleRecord): string {
  return sale.items?.[0]?.product?.name?.trim() || "Venda";
}

function buildAssinaturaInput(
  sale: SaleRecord,
  input: AsaasPaymentLinkInput,
): Parameters<typeof createAssinatura>[0] {
  const client = validatePaymentLinkClient(input);

  if (!input.ciclo) {
    throw new Error("Ciclo da assinatura é obrigatório.");
  }

  return {
    ...client,
    descricao: getPaymentDescription(sale),
    valor: input.amount,
    ciclo: input.ciclo,
    primeiraCobranca: input.dueDate,
    billingType: input.billingType,
    maxPagamentos: input.totalInstallments ?? 1,
  };
}

function buildCobrancaInput(
  sale: SaleRecord,
  input: AsaasPaymentLinkInput,
): Parameters<typeof createCobranca>[0] {
  const client = validatePaymentLinkClient(input);
  const isInstallment = input.type === "INSTALLMENT";
  const numParcelas = isInstallment ? (input.totalInstallments ?? 1) : 1;
  const valorTotal = isInstallment
    ? input.amount * numParcelas
    : input.amount;

  return {
    ...client,
    descricao: getPaymentDescription(sale),
    valorTotal,
    numParcelas,
    primeiraVencimento: input.dueDate,
    billingType: input.billingType,
  };
}

async function createAsaasLinkForPayment(
  sale: SaleRecord,
  input: AsaasPaymentLinkInput,
): Promise<string> {
  if (input.type === "SUBSCRIPTION") {
    const assinatura = await createAssinatura(buildAssinaturaInput(sale, input));
    return assinatura.linkPagamento;
  }

  if (["FULL_PAYMENT", "INSTALLMENT", "ENTRY"].includes(input.type)) {
    const cobranca = await createCobranca(buildCobrancaInput(sale, input));
    return cobranca.linkPagamento;
  }

  throw new Error("Forma de pagamento não suportada para geração de link.");
}

function buildClientUpdate(input: AsaasPaymentLinkInput): UpdateSaleClient {
  return {
    nameCiphertext: input.client.nome.trim(),
    documentCiphertext: input.client.cpf.trim() || null,
    telefone: input.client.telefone.trim(),
    ...(input.client.email?.trim() ? { email: input.client.email.trim() } : {}),
  };
}

function mergePaymentLinkIntoSale(
  sale: SaleRecord,
  paymentId: string,
  linkPagamento: string,
): SaleRecord {
  return {
    ...sale,
    payments: (sale.payments ?? []).map((item) => (
      item.id === paymentId
        ? {
          ...item,
          linkPagamento,
          gateway: "ASAAS",
        }
        : item
    )),
  };
}

export type CreateAsaasPaymentLinkResult = {
  sale: SaleRecord;
  linkPagamento: string;
};

export async function createAsaasPaymentLinkForSale(
  saleId: string,
  paymentId: string,
  input: AsaasPaymentLinkInput,
): Promise<CreateAsaasPaymentLinkResult> {
  const sale = await getSaleById(saleId);
  const payment = (sale.payments ?? []).find((item) => item.id === paymentId);

  if (!payment) {
    throw new Error("Pagamento não encontrado.");
  }

  if (payment.gateway === "APPMAX") {
    throw new Error("Gere o link Appmax nos detalhes do pagamento.");
  }

  if (payment.linkPagamento) {
    throw new Error("Este pagamento já possui link.");
  }

  const linkPagamento = await createAsaasLinkForPayment(sale, input);

  await updateSale(saleId, {
    clients: [buildClientUpdate(input)],
    payments: [buildAsaasPaymentUpdate(payment, input, linkPagamento)],
  });

  const updatedSale = await getSaleById(saleId);

  return {
    linkPagamento,
    sale: mergePaymentLinkIntoSale(updatedSale, paymentId, linkPagamento),
  };
}

export async function fetchSalesDashboard(payload: SalesDashboardRequest): Promise<SalesDashboardResponse> {
  const { signal, from, to, ...body } = payload;
  const period = reportPeriodQuery(from, to);
  const response = await apiRequest<SalesDashboardEnvelope>(CORE_API_URL, "/sales/dashboard", {
    method: "POST",
    body: period ? { ...body, from: period.from, to: period.to } : body,
    signal,
  });

  const periods = (response.data?.data ?? []).map((period) => ({
    ...period,
    totalSales: Number(period.totalSales ?? 0),
    totalSalesAmount: Number(period.totalSalesAmount ?? 0),
    totalComission: Number(period.totalComission ?? 0),
    grossPayments: Number(period.grossPayments ?? 0),
    netReceived: Number(period.netReceived ?? 0),
    fixedCosts: Number(period.fixedCosts ?? 0),
    starsInPeriod: Number(period.starsInPeriod ?? 0),
    minimumMonthlySales: Number(period.minimumMonthlySales ?? 0),
  }));

  return {
    periods,
    summary: {
      careerPlan: {
        minimumMonthlySales: Number(response.data?.summary?.careerPlan?.minimumMonthlySales ?? 0),
        monthlyGoalSales: Number(response.data?.summary?.careerPlan?.monthlyGoalSales ?? 0),
      },
      displayCurrency: response.data?.summary?.displayCurrency,
      rates: response.data?.summary?.rates,
      rateDate: response.data?.summary?.rateDate,
      ratesStale: response.data?.summary?.ratesStale,
    },
  };
}
