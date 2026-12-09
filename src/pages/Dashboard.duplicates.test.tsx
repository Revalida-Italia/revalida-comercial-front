import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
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

function admin(): UserProfile {
  return { sub: "user_1", email: "admin@example.com", role: "ADMIN", roles: ["ADMIN"] };
}

function sale(id: string, productName: string, subscriptionId?: string): SaleRecord {
  return {
    id,
    sellerId: "seller_1",
    currency: "BRL",
    status: "PENDING",
    asaasSubscriptionId: subscriptionId ?? null,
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

describe("dashboard duplicate subscription filter", () => {
  beforeEach(() => {
    dismissRelease(RELEASE_NOTES_VERSION);
    setSession({ accessToken: "token" });
    setProfile(admin());
    vi.mocked(listGatewayFees).mockResolvedValue([]);
    vi.mocked(listSales).mockResolvedValue({
      sales: [sale("sale_ana", "Curso Ana", "sub_a"), sale("sale_bruno", "Curso Bruno")],
      summary: { totalSales: 2, totalAmount: 0 },
    });
    vi.mocked(listAsaasDuplicates).mockResolvedValue([{
      customerId: "cus_ana",
      studentName: "Ana Carolina",
      saleId: "sale_ana",
      saleSubscriptionId: "pay_cobranca",
      duplicate: true,
      subscriptions: [{
        id: "sub_a",
        pointedBySale: false,
        value: 2000,
        nextDueDate: "2026-12-10",
        hasPaidCharge: true,
      }],
    }]);
  });

  afterEach(() => {
    clearSession();
    vi.clearAllMocks();
  });

  it("marks the duplicate row and filters the list to those sales", async () => {
    renderDashboard();

    expect(await screen.findByRole("heading", { name: "Curso Ana" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Curso Bruno" })).toBeInTheDocument();
    expect(screen.getByText("Conferir assinatura")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Assinatura duplicada" }));

    expect(screen.getByRole("heading", { name: "Curso Ana" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Curso Bruno" })).toBeNull();
    expect(screen.getByRole("button", { name: "Assinatura duplicada" })).toHaveAttribute("aria-pressed", "true");
  });
});
