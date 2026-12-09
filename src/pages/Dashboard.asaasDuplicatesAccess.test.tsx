import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { dismissRelease, RELEASE_NOTES_VERSION } from "@/features/dashboard/releaseNotes";
import { clearSession, setProfile, setSession, type UserProfile } from "@/lib/session";
import type { SaleRecord } from "@/services/commercialApi";
import Dashboard from "./Dashboard";

vi.mock("@/features/sales-dashboard/SalesDashboardFeature", () => ({
  default: () => null,
}));

vi.mock("@/services/commercialApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/commercialApi")>("@/services/commercialApi");
  return {
    ...actual,
    listSales: vi.fn(),
    listAsaasDuplicates: vi.fn(),
    listGatewayFees: vi.fn(),
    fetchSalesDashboard: vi.fn(),
  };
});

const { listSales, listAsaasDuplicates, listGatewayFees } = await import("@/services/commercialApi");

function profile(role: "SELLER" | "ADMIN" | "FIXED_COSTS_MANAGER"): UserProfile {
  return { sub: "user_1", email: "user@example.com", role, roles: [role] };
}

function sale(id: string, productName: string): SaleRecord {
  return {
    id,
    sellerId: "seller_1",
    currency: "BRL",
    status: "PENDING",
    asaasSubscriptionId: "pay_cobranca",
    createdAt: "2026-10-01T12:00:00.000Z",
    updatedAt: "2026-10-01T12:00:00.000Z",
    clients: [{
      id: `client_${id}`,
      saleId: id,
      nameCiphertext: productName,
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
    }],
    items: [{
      id: `item_${id}`,
      saleId: id,
      productId: `prod_${id}`,
      releaseDate: "2026-10-01",
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
      product: { id: `prod_${id}`, name: productName },
    }],
    payments: [],
    commissions: [],
  };
}

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe("dashboard asaas duplicate access", () => {
  beforeEach(() => {
    dismissRelease(RELEASE_NOTES_VERSION);
    setSession({ accessToken: "token" });
    vi.mocked(listGatewayFees).mockResolvedValue([]);
    vi.mocked(listSales).mockResolvedValue({
      sales: [sale("sale_ana", "Curso Ana"), sale("sale_bruno", "Curso Bruno")],
      summary: { totalSales: 2, totalAmount: 0 },
    });
    vi.mocked(listAsaasDuplicates).mockResolvedValue([{
      customerId: "cus_ana",
      studentName: "Ana Carolina",
      saleId: "sale_ana",
      saleSubscriptionId: "pay_cobranca",
      duplicate: false,
      subscriptions: [{
        id: "sub_a",
        pointedBySale: false,
        value: 2000,
        nextDueDate: "2026-12-10",
        hasPaidCharge: false,
      }],
    }]);
  });

  afterEach(() => {
    clearSession();
    vi.clearAllMocks();
  });

  it("hides the filter from a seller and does not ask for duplicates", async () => {
    setProfile(profile("SELLER"));
    renderDashboard();

    expect(await screen.findByRole("heading", { name: "Curso Ana" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assinatura duplicada" })).toBeNull();
    expect(screen.queryByText("Conferir assinatura")).toBeNull();
    expect(listAsaasDuplicates).not.toHaveBeenCalled();
  });

  it("shows the filter to the fixed costs manager", async () => {
    setProfile(profile("FIXED_COSTS_MANAGER"));
    renderDashboard();

    expect(await screen.findByRole("button", { name: "Assinatura duplicada" })).toBeInTheDocument();
    expect(screen.queryByText("Conferir assinatura")).toBeNull();
  });

  it.each(["ASAAS_NOT_CONFIGURED", "ASAAS_PRODUCTION_FORBIDDEN"] as const)(
    "keeps the sales list when Asaas answers %s",
    async (code) => {
      setProfile(profile("ADMIN"));
      const failure = Object.assign(new Error(code), { status: 503, code });
      vi.mocked(listAsaasDuplicates).mockRejectedValue(failure);
      renderDashboard();

      expect(await screen.findByRole("heading", { name: "Curso Ana" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Curso Bruno" })).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("Não foi possível consultar o Asaas");
      expect(screen.queryByText(code)).toBeNull();
      expect(screen.getByRole("button", { name: "Assinatura duplicada" })).toBeDisabled();
    },
  );
});
