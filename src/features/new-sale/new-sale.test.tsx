import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setProfile } from "@/lib/session";
import { todayIso } from "./courses/dates";
import NewSaleFeature from "./new-sale";
import EditSaleFeature from "./edit-sale";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({ id, value, onChange }: { id?: string; value?: string; onChange: (value: string) => void }) => (
    <input id={id} aria-label="Selecionar data" value={value ?? ""} onChange={(event) => onChange(event.target.value)} />
  ),
}));
vi.mock("@/services/commercialApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/commercialApi")>("@/services/commercialApi");
  return {
    ...actual,
    createSale: vi.fn(),
    getSaleById: vi.fn(),
    updateSale: vi.fn(),
    createAppmaxPaymentLink: vi.fn(),
    listGatewayFees: vi.fn(),
    createAsaasPaymentLinkForSale: vi.fn(),
  };
});
vi.mock("@/services/productsApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/productsApi")>("@/services/productsApi");
  return { ...actual, listProducts: vi.fn() };
});
vi.mock("@/features/new-sale/courses/catalogApi", () => ({
  listCourseCatalog: vi.fn(),
  catalogUsesMock: () => false,
}));

vi.mock("@/services/contractsApi", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/services/contractsApi")>(),
  listSaleStudents: vi.fn().mockResolvedValue([]),
}));

const { createSale, createAppmaxPaymentLink, getSaleById, updateSale, listGatewayFees } = await import("@/services/commercialApi");
const { listProducts } = await import("@/services/productsApi");
const { listCourseCatalog } = await import("@/features/new-sale/courses/catalogApi");
const { toast } = await import("sonner");

function renderWizard(path = "/nova-venda") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/nova-venda" element={<NewSaleFeature />} />
          <Route path="/vendas/:id/editar" element={<EditSaleFeature />} />
          <Route path="/vendas/:id" element={<div>Detalhes da venda</div>} />
          <Route path="/vendas/:id/contrato" element={<div>CONTRATO</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function pick(triggerIndex: number, optionName: string | RegExp) {
  const trigger = screen.getAllByRole("combobox")[triggerIndex];
  fireEvent.pointerDown(trigger, { pointerId: 1, button: 0, pointerType: "mouse" });
  fireEvent.click(trigger);
  const option = await screen.findByRole("option", { name: optionName });
  if (optionName === "WISE") {
    expect(screen.queryByRole("option", { name: "APPMAX" })).not.toBeInTheDocument();
  }
  fireEvent.click(option);
}

function clickNext() {
  const buttons = screen.getAllByRole("button", { name: "Próximo" }).filter((button) => !button.hasAttribute("disabled"));
  fireEvent.click(buttons[0]);
}

async function reachPayments(options?: { translation?: boolean }) {
  fireEvent.change(screen.getByPlaceholderText("Nome completo"), { target: { value: "Maria Souza" } });
  fireEvent.change(screen.getByPlaceholderText("+55 (34) 99999-9999"), { target: { value: "11988880000" } });
  fireEvent.click(screen.getByRole("button", { name: "Próximo" }));

  fireEvent.click(await screen.findByRole("checkbox", { name: /Documentação/ }));
  if (options?.translation) {
    const group = screen.getByRole("radiogroup", { name: "Tradução juramentada" });
    fireEvent.click(within(group).getByRole("radio", { name: "Sim" }));
  }
  const end = screen.getByLabelText("Fim");
  fireEvent.change(end, { target: { value: "20/08/2030" } });
  fireEvent.blur(end);
  clickNext();

  await screen.findByRole("heading", { name: "Pagamentos" });
}

async function fillAndConfirm(options?: { translation?: boolean }) {
  await reachPayments(options);
  await pick(0, "WISE");
  await pick(1, /À vista/);
  await pick(2, "PIX");
  fireEvent.change(screen.getByPlaceholderText("0,00"), { target: { value: "1500" } });
  const dates = screen.getAllByLabelText("Selecionar data");
  fireEvent.change(dates[dates.length - 1], { target: { value: "2026-10-20" } });
  fireEvent.click(screen.getByRole("button", { name: "Próximo" }));

  fireEvent.click(await screen.findByRole("button", { name: "Confirmar venda" }));
}

beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture ??= () => false;
  HTMLElement.prototype.setPointerCapture ??= () => {};
  HTMLElement.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  vi.mocked(listProducts).mockResolvedValue([{ id: "prod-1", name: "Curso Start" }]);
  vi.mocked(listCourseCatalog).mockResolvedValue({
    modules: [{ id: "mod-1", name: "Documentação", thumbnailUrl: null, courseIds: ["course-start"], visibleInCommercial: true }],
    courses: [{ id: "course-start", name: "Curso Start", thumbnailUrl: null }],
  });
  vi.mocked(listGatewayFees).mockResolvedValue([
    { gateway: "WISE", paymentOptions: [{ paymentType: "FULL_PAYMENT", feeRate: 0 }] },
    { gateway: "APPMAX", paymentOptions: [{ paymentType: "FULL_PAYMENT", feeRate: 0, isActive: false }] },
  ]);
  vi.mocked(createSale).mockResolvedValue({ id: "sale-99", payments: [] } as never);
});

describe("new sale", () => {
  it("restaura o máximo Appmax na edição e salva o novo limite", async () => {
    vi.mocked(listGatewayFees).mockResolvedValue([{
      gateway: "APPMAX", paymentOptions: [{ paymentType: "INSTALLMENT", feeRate: 0 }],
    }]);
    vi.mocked(getSaleById).mockResolvedValue({
      id: "sale-99", currency: "BRL", status: "PENDING",
      clients: [{ nameCiphertext: "Maria Souza", telefone: "11988880000" }],
      items: [{ productId: "product-1" }],
      payments: [{ gateway: "APPMAX", type: "INSTALLMENT", amount: 100, totalInstallments: 5, dueDate: "2026-12-10" }],
    } as never);
    renderWizard("/vendas/sale-99/editar?step=3");
    const max = await screen.findByLabelText("Máximo de parcelas *");
    expect(max).toHaveValue(5);
    fireEvent.change(max, { target: { value: "13" } });
    expect(screen.getByRole("button", { name: "Próximo" })).toBeDisabled();
    fireEvent.change(max, { target: { value: "10" } });
    clickNext();
    fireEvent.click(await screen.findByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(updateSale).toHaveBeenCalledWith("sale-99", expect.objectContaining({
      payments: [expect.objectContaining({ gateway: "APPMAX", type: "INSTALLMENT", amount: 100, totalInstallments: 10 })],
    })));
  });

  it.each(["emitido", "indisponível"])("envia o máximo escolhido e abre o contrato com o link Appmax %s", async (outcome) => {
    setProfile({ sub: "seller-1", email: "s@example.com", name: "Seller", role: "SELLER", roles: ["SELLER"] });
    if (outcome === "indisponível") {
      vi.mocked(createAppmaxPaymentLink).mockRejectedValueOnce(new Error("Appmax indisponível"));
    } else {
      vi.mocked(createAppmaxPaymentLink).mockResolvedValueOnce("https://checkout.example/pl/42");
    }
    vi.mocked(listGatewayFees).mockResolvedValue([{
      gateway: "APPMAX",
      paymentOptions: ["ENTRY", "SUBSCRIPTION", "FULL_PAYMENT", "INSTALLMENT"].map(paymentType => ({ paymentType, feeRate: 0 })),
    }]);
    vi.mocked(createSale).mockResolvedValue({
      id: "sale-99", payments: [{ id: "payment-77", gateway: "APPMAX", status: "PENDING" }],
    } as never);
    renderWizard();
    await reachPayments();
    await pick(0, "APPMAX");
    const method = screen.getAllByRole("combobox")[1];
    fireEvent.click(method);
    expect(await screen.findByRole("option", { name: /Pix/ })).toBeInTheDocument();
    expect(screen.getAllByRole("option")).toHaveLength(2);
    fireEvent.click(screen.getByRole("option", { name: /Parcelamento/ }));
    expect(screen.getByText(/Links Appmax permitem parcelamento em até 12x sem juros/)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("0,00"), { target: { value: "100" } });
    fireEvent.change(screen.getByLabelText("Selecionar data"), { target: { value: "2026-12-10" } });
    const max = screen.getByLabelText("Máximo de parcelas *");
    expect(max).toHaveAttribute("max", "12");
    fireEvent.change(max, { target: { value: "13" } });
    expect(screen.getByRole("button", { name: "Próximo" })).toBeDisabled();
    fireEvent.change(max, { target: { value: "12" } });
    clickNext();
    fireEvent.click(await screen.findByRole("button", { name: "Confirmar venda" }));
    await waitFor(() => expect(createSale).toHaveBeenCalledWith(expect.objectContaining({
      payments: [expect.objectContaining({ gateway: "APPMAX", type: "INSTALLMENT", amount: 100, totalInstallments: 12 })],
    })));
    expect(await screen.findByText("CONTRATO")).toBeInTheDocument();
    expect(createAppmaxPaymentLink).toHaveBeenCalledWith("sale-99", "payment-77");
    expect(createSale).toHaveBeenCalledTimes(1);
    if (outcome === "indisponível") {
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Venda salva"));
    }
  });

  it("loads the published courses once and does not offer a generic product", async () => {
    setProfile({ sub: "seller-1", email: "s@example.com", name: "Seller", role: "SELLER", roles: ["SELLER"] });
    renderWizard();
    fireEvent.change(screen.getByPlaceholderText("Nome completo"), { target: { value: "Maria Souza" } });
    fireEvent.change(screen.getByPlaceholderText("+55 (34) 99999-9999"), { target: { value: "11988880000" } });
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    const module = await screen.findByRole("checkbox", { name: /Documentação/ });
    expect(module).toHaveTextContent("Curso Start");
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(screen.queryByText("Programa Revalida Italia")).toBeNull();
    fireEvent.change(screen.getByLabelText("Buscar curso ou módulo"), { target: { value: "doc" } });
    expect(listCourseCatalog).toHaveBeenCalledTimes(1);
    expect(listProducts).not.toHaveBeenCalled();
  });

  it("opens the contract for the created sale when the person can generate contracts", async () => {
    setProfile({ sub: "seller-1", email: "s@example.com", name: "Seller", role: "SELLER", roles: ["SELLER"] });
    renderWizard();

    await fillAndConfirm();

    expect(await screen.findByText("CONTRATO")).toBeInTheDocument();
    expect(createSale).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith("Venda criada com sucesso.");
    expect(screen.queryByRole("button", { name: "Confirmar venda" })).toBeNull();
  });

  it("keeps the finished sale on the first step when the person cannot generate contracts", async () => {
    setProfile({
      sub: "costs-1",
      email: "c@example.com",
      name: "Costs",
      role: "FIXED_COSTS_MANAGER",
      roles: ["FIXED_COSTS_MANAGER"],
    });
    renderWizard();

    await fillAndConfirm();

    await waitFor(() => expect(screen.getByPlaceholderText("Nome completo")).toHaveValue(""));
    expect(screen.getByRole("heading", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.queryByText("CONTRATO")).toBeNull();
    expect(screen.queryByRole("button", { name: "Confirmar venda" })).toBeNull();
    expect(screen.getByPlaceholderText("Nome completo")).toHaveValue("");
    expect(toast.success).toHaveBeenCalledWith("Venda criada com sucesso.");
    expect(createSale).toHaveBeenCalledTimes(1);
  });

  it("sends Tradução juramentada as Sim on the sale itself", async () => {
    setProfile({ sub: "seller-1", email: "s@example.com", name: "Seller", role: "SELLER", roles: ["SELLER"] });
    renderWizard();

    await fillAndConfirm({ translation: true });

    await waitFor(() => expect(createSale).toHaveBeenCalled());
    const body = vi.mocked(createSale).mock.calls[0][0];
    expect(body.translationIncluded).toBe(true);
    expect(body.apostilleIncluded).toBe(false);
    expect(body.postalExpensesIncluded).toBe(false);
    expect(body.decreeIncluded).toBe(false);
    expect(body).not.toHaveProperty("services");
    expect(body.items).toEqual([
      expect.objectContaining({ kind: "module", moduleId: "mod-1" }),
    ]);
    expect(body.items.some((item) => "kind" in item && item.kind === "course")).toBe(false);
  });

  it("preenche a data da venda com hoje e sempre envia soldAt", async () => {
    setProfile({ sub: "seller-1", email: "s@example.com", name: "Seller", role: "SELLER", roles: ["SELLER"] });
    const today = todayIso();
    renderWizard();

    await reachPayments();
    await pick(0, "WISE");
    await pick(1, /À vista/);
    await pick(2, "PIX");
    fireEvent.change(screen.getByPlaceholderText("0,00"), { target: { value: "1500" } });
    fireEvent.change(screen.getByLabelText("Selecionar data"), { target: { value: "2026-01-13" } });
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));

    const soldAt = await screen.findByLabelText("Data da venda");
    expect(soldAt).toHaveValue(today);
    fireEvent.click(screen.getByRole("button", { name: "Confirmar venda" }));

    await waitFor(() => expect(createSale).toHaveBeenCalledWith(expect.objectContaining({ soldAt: today })));
    const body = vi.mocked(createSale).mock.calls[0][0];
    expect(body.payments[0]?.dueDate).toBe("2026-01-13");
    expect(body.soldAt).toBe(today);
  });

  it("envia a data da venda escolhida na criação", async () => {
    setProfile({ sub: "seller-1", email: "s@example.com", name: "Seller", role: "SELLER", roles: ["SELLER"] });
    renderWizard();

    await reachPayments();
    await pick(0, "WISE");
    await pick(1, /À vista/);
    await pick(2, "PIX");
    fireEvent.change(screen.getByPlaceholderText("0,00"), { target: { value: "1500" } });
    fireEvent.change(screen.getByLabelText("Selecionar data"), { target: { value: "2026-01-13" } });
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));

    const soldAt = await screen.findByLabelText("Data da venda");
    fireEvent.change(soldAt, { target: { value: "2026-12-13" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar venda" }));

    await waitFor(() => expect(createSale).toHaveBeenCalledWith(expect.objectContaining({ soldAt: "2026-12-13" })));
  });

  it("mantém a data da venda na edição mesmo com parcela Hotmart em outra data", async () => {
    vi.mocked(getSaleById).mockResolvedValue({
      id: "sale-99",
      currency: "BRL",
      status: "PENDING",
      soldAt: "2026-12-13T15:00:00.000Z",
      clients: [{ nameCiphertext: "Maria Souza", telefone: "11988880000" }],
      items: [{ productId: "product-1" }],
      payments: [{
        gateway: "HOTMART",
        type: "INSTALLMENT",
        amount: 100,
        totalInstallments: 2,
        dueDate: "2026-01-13",
        billingType: "PIX",
      }],
    } as never);
    renderWizard("/vendas/sale-99/editar?step=4");

    expect(await screen.findByLabelText("Data da venda")).toHaveValue("2026-12-13");
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(updateSale).toHaveBeenCalledWith("sale-99", expect.objectContaining({
      soldAt: "2026-12-13",
    })));
  });

  it("preenche a edição sem data com hoje e ainda envia soldAt", async () => {
    const today = todayIso();
    vi.mocked(getSaleById).mockResolvedValue({
      id: "sale-99",
      currency: "BRL",
      status: "PENDING",
      soldAt: null,
      clients: [{ nameCiphertext: "Maria Souza", telefone: "11988880000" }],
      items: [{ productId: "product-1" }],
      payments: [{
        gateway: "HOTMART",
        type: "INSTALLMENT",
        amount: 100,
        totalInstallments: 2,
        dueDate: "2026-01-13",
        billingType: "PIX",
      }],
    } as never);
    renderWizard("/vendas/sale-99/editar?step=4");

    const soldAt = await screen.findByLabelText("Data da venda");
    expect(soldAt).toHaveValue(today);
    fireEvent.change(soldAt, { target: { value: "" } });
    expect(soldAt).toHaveValue(today);
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(updateSale).toHaveBeenCalledWith("sale-99", expect.objectContaining({
      soldAt: today,
    })));
  });
});
