import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import NewSaleFeature from "./new-sale";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({ value, onChange }: { value?: string; onChange: (value: string) => void }) => (
    <input aria-label="Selecionar data" value={value ?? ""} onChange={(event) => onChange(event.target.value)} />
  ),
}));
vi.mock("@/services/commercialApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/commercialApi")>("@/services/commercialApi");
  return {
    ...actual,
    createSale: vi.fn(),
    listGatewayFees: vi.fn(),
    getCommercialConfig: vi.fn(),
    createAsaasPaymentLinkForSale: vi.fn(),
  };
});
vi.mock("@/features/new-sale/courses/catalogApi", () => ({
  listCourseCatalog: vi.fn(),
  catalogUsesMock: () => false,
}));

const { listGatewayFees, getCommercialConfig } = await import("@/services/commercialApi");
const { listCourseCatalog } = await import("@/features/new-sale/courses/catalogApi");

function renderWizard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/nova-venda"]}>
        <Routes>
          <Route path="/nova-venda" element={<NewSaleFeature />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function clickNext() {
  const buttons = screen.getAllByRole("button", { name: "Próximo" }).filter((button) => !button.hasAttribute("disabled"));
  fireEvent.click(buttons[0]);
}

async function openPayments() {
  fireEvent.change(screen.getByPlaceholderText("Nome completo"), { target: { value: "Maria Souza" } });
  fireEvent.change(screen.getByPlaceholderText("+55 (34) 99999-9999"), { target: { value: "11988880000" } });
  fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
  fireEvent.click(await screen.findByRole("checkbox", { name: /Documentação/ }));
  const end = screen.getByLabelText("Fim");
  fireEvent.change(end, { target: { value: "20/08/2030" } });
  fireEvent.blur(end);
  clickNext();
  await screen.findByRole("heading", { name: "Pagamentos" });
}

async function openGateway() {
  const trigger = screen.getAllByRole("combobox")[0];
  fireEvent.pointerDown(trigger, { pointerId: 1, button: 0, pointerType: "mouse" });
  fireEvent.click(trigger);
}

beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture ??= () => false;
  HTMLElement.prototype.setPointerCapture ??= () => {};
  HTMLElement.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.mocked(listCourseCatalog).mockResolvedValue({
    modules: [{ id: "mod-1", name: "Documentação", thumbnailUrl: null, courseIds: ["course-start"], visibleInCommercial: true }],
    courses: [{ id: "course-start", name: "Curso Start", thumbnailUrl: null }],
  });
  vi.mocked(listGatewayFees).mockResolvedValue([
    { gateway: "WISE", paymentOptions: [{ paymentType: "FULL_PAYMENT", feeRate: 0 }] },
    { gateway: "ASAAS", paymentOptions: [{ paymentType: "SUBSCRIPTION", feeRate: 17 }] },
  ]);
  vi.mocked(getCommercialConfig).mockResolvedValue(null);
});

describe("new sale Asaas gateway", () => {
  it("hides Asaas while the flag is off", async () => {
    renderWizard();
    await openPayments();

    expect(screen.getByText("Asaas indisponível para novas vendas")).toBeInTheDocument();
    await openGateway();
    expect(screen.getByRole("option", { name: "WISE" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "ASAAS" })).not.toBeInTheDocument();
  });

  it("shows Asaas when config turns the flag on", async () => {
    vi.mocked(getCommercialConfig).mockResolvedValue({ ASAAS_NEW_SALES_ENABLED: true });
    renderWizard();
    await openPayments();

    expect(screen.queryByText("Asaas indisponível para novas vendas")).not.toBeInTheDocument();
    await openGateway();
    expect(await screen.findByRole("option", { name: "ASAAS" })).toBeInTheDocument();
  });

  it("uses the frontend flag only when config does not send one", async () => {
    vi.stubEnv("VITE_ASAAS_NEW_SALES_ENABLED", "true");
    renderWizard();
    await openPayments();

    await openGateway();
    expect(await screen.findByRole("option", { name: "ASAAS" })).toBeInTheDocument();
  });

  it("lets config keep Asaas off even when the frontend flag is on", async () => {
    vi.stubEnv("VITE_ASAAS_NEW_SALES_ENABLED", "true");
    vi.mocked(getCommercialConfig).mockResolvedValue({ data: { ASAAS_NEW_SALES_ENABLED: false } });
    renderWizard();
    await openPayments();

    expect(screen.getByText("Asaas indisponível para novas vendas")).toBeInTheDocument();
    await openGateway();
    expect(screen.queryByRole("option", { name: "ASAAS" })).not.toBeInTheDocument();
  });
});
