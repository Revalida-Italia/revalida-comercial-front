import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SaleRecord } from "@/services/commercialApi";
import EditSaleFeature from "./edit-sale";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/services/commercialApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/commercialApi")>("@/services/commercialApi");
  return {
    ...actual,
    getSaleById: vi.fn(),
    listGatewayFees: vi.fn(),
    updateSale: vi.fn(),
    createAsaasPaymentLinkForSale: vi.fn(),
  };
});
vi.mock("@/services/productsApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/productsApi")>("@/services/productsApi");
  return { ...actual, listProducts: vi.fn() };
});
vi.mock("@/services/subscriptionsApi", () => ({
  createAssinatura: vi.fn(),
}));

const { getSaleById, listGatewayFees, updateSale, createAsaasPaymentLinkForSale } = await import("@/services/commercialApi");
const { listProducts } = await import("@/services/productsApi");
const { createAssinatura } = await import("@/services/subscriptionsApi");

function plain(value: string | null | undefined): string {
  return (value ?? "").replace(/[\u00a0\u202f]/g, " ");
}

function dueOn(month: number, day: number): string {
  return `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function subscriptionSale(): SaleRecord {
  const stamp = "2026-10-01T00:00:00.000Z";
  const charge = (
    id: string,
    type: string,
    amount: string,
    installmentNumber: number | null,
    totalInstallments: number | null,
    dueDate: string,
  ) => ({
    id,
    saleId: "sale-1",
    type,
    gateway: "ASAAS",
    amount,
    status: installmentNumber === 1 ? "PAID" : "PENDING",
    paymentDate: installmentNumber === 1 ? dueDate : null,
    billingType: "PIX",
    ciclo: type === "SUBSCRIPTION" ? "MONTHLY" : null,
    ...(installmentNumber ? { installmentNumber } : {}),
    ...(totalInstallments ? { totalInstallments } : {}),
    dueDate,
    linkPagamento: id.endsWith("-1") && type === "SUBSCRIPTION" ? `https://asaas.example/${id}` : null,
    cobrancaExternalId: id.endsWith("-1") && type === "SUBSCRIPTION" ? `asaas_${id}` : null,
    createdAt: stamp,
    updatedAt: stamp,
    commission: {
      id: `cm-${id}`,
      saleId: "sale-1",
      paymentId: id,
      sellerId: "seller-1",
      amount: "180",
      status: installmentNumber === 1 ? "PAID" : "PENDING",
      paidAt: installmentNumber === 1 ? "2026-11-08T00:00:00.000Z" : null,
    },
  });

  return {
    id: "sale-1",
    sellerId: "seller-1",
    currency: "BRL",
    status: "PENDING",
    asaasSubscriptionId: "sub_asaas_9",
    soldAt: "2026-01-05",
    createdAt: stamp,
    updatedAt: stamp,
    clients: [{
      id: "client-1",
      saleId: "sale-1",
      nameCiphertext: "Maria Souza",
      telefone: "11988880000",
      createdAt: stamp,
      updatedAt: stamp,
    }],
    items: [{
      id: "item-1",
      saleId: "sale-1",
      productId: "prod-1",
      releaseDate: "2026-01-05",
      createdAt: stamp,
      updatedAt: stamp,
      product: { id: "prod-1", name: "Curso Start" },
    }],
    payments: [
      charge("entry", "ENTRY", "5083.34", null, null, dueOn(1, 5)),
      ...Array.from({ length: 6 }, (_, index) => charge(
        `parcel-${index + 1}`,
        "INSTALLMENT",
        "3319.44",
        index + 1,
        6,
        dueOn(index + 2, 5),
      )),
      ...Array.from({ length: 9 }, (_, index) => charge(
        `block-a-${index + 1}`,
        "SUBSCRIPTION",
        "2000",
        index + 1,
        9,
        dueOn(index + 1, 10),
      )),
      ...Array.from({ length: 9 }, (_, index) => charge(
        `block-b-${index + 1}`,
        "SUBSCRIPTION",
        "2000",
        index + 1,
        9,
        dueOn(index + 1, 20),
      )),
    ],
    commissions: [],
  };
}

function renderEdit() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/vendas/sale-1/editar?step=3"]}>
        <Routes>
          <Route path="/vendas/:id/editar" element={<EditSaleFeature />} />
          <Route path="/vendas/:id" element={<div>DETALHE</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(listProducts).mockResolvedValue([{ id: "prod-1", name: "Curso Start" }]);
  vi.mocked(listGatewayFees).mockResolvedValue([
    {
      gateway: "ASAAS",
      paymentOptions: [
        { paymentType: "ENTRY", feeRate: 0 },
        { paymentType: "INSTALLMENT", feeRate: 0 },
        { paymentType: "SUBSCRIPTION", feeRate: 0 },
      ],
    },
  ]);
  vi.mocked(getSaleById).mockResolvedValue(subscriptionSale());
  vi.mocked(updateSale).mockResolvedValue(undefined);
});

describe("edit sale subscription", () => {
  it("shows the installment amount, not the block sum", async () => {
    renderEdit();

    const lines = await screen.findAllByText(/Valor deste pagamento/);
    const texts = lines.map((line) => plain(line.textContent));
    expect(texts.filter((text) => text.includes("R$ 5.083,34"))).toHaveLength(1);
    expect(texts.filter((text) => text.includes("R$ 3.319,44"))).toHaveLength(6);
    expect(texts.filter((text) => text.includes("R$ 2.000,00"))).toHaveLength(18);
    const body = plain(document.body.textContent);
    expect(body).not.toContain("18.000");
    expect(body).not.toContain("19.916");
  });

  it("saves an untouched sale with the same payments", async () => {
    const sale = subscriptionSale();
    vi.mocked(getSaleById).mockResolvedValue(sale);
    renderEdit();
    await screen.findAllByText(/Valor deste pagamento/);

    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    fireEvent.click(await screen.findByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(updateSale).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(updateSale).mock.calls[0][1];
    const sent = payload.payments ?? [];

    expect(payload.soldAt).toBe("2026-01-05");
    expect(payload.asaasSubscriptionId).toBe("sub_asaas_9");
    expect(payload.clients).toEqual([
      expect.objectContaining({ nameCiphertext: "Maria Souza", documentCiphertext: null }),
    ]);
    expect(sent).toHaveLength(sale.payments.length);
    expect(sent.map((payment) => payment.id)).toEqual(sale.payments.map((payment) => payment.id));
    expect(sent.map((payment) => payment.amount)).toEqual(sale.payments.map((payment) => Number(payment.amount)));
    expect(sent.map((payment) => payment.installmentNumber ?? null)).toEqual(
      sale.payments.map((payment) => payment.installmentNumber ?? null),
    );
    expect(sent.filter((payment) => payment.installmentNumber).every((payment) => payment.totalInstallments == null)).toBe(true);
    expect(sent.some((payment) => payment.amount === 3319.44 * 6 || payment.amount === 2000 * 9)).toBe(false);
    expect(sent.find((payment) => payment.id === "parcel-1")).toMatchObject({ status: "PAID", amount: 3319.44 });
    expect(sent.find((payment) => payment.id === "block-a-1")).toMatchObject({
      status: "PAID",
      amount: 2000,
      installmentNumber: 1,
      asaasSubscriptionId: "sub_asaas_9",
      linkPagamento: "https://asaas.example/block-a-1",
      cobrancaExternalId: "asaas_block-a-1",
    });
    expect(sent.every((payment) => !("commission" in payment))).toBe(true);
    expect(createAssinatura).not.toHaveBeenCalled();
    expect(createAsaasPaymentLinkForSale).not.toHaveBeenCalled();
  });
});
