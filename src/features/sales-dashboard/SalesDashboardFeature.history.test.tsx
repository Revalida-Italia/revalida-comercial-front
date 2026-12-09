import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearSession, setProfile, setSession, type UserProfile } from "@/lib/session";
import { fetchSalesDashboard, type SalesDashboardPeriod } from "@/services/commercialApi";
import SalesDashboardFeature from "./SalesDashboardFeature";

vi.mock("@/services/commercialApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/commercialApi")>("@/services/commercialApi");
  return {
    ...actual,
    fetchSalesDashboard: vi.fn(),
  };
});

const sellerId = "11111111-1111-4111-8111-111111111111";

function period(month: string, totalSales: number, grossPayments: number): SalesDashboardPeriod {
  return {
    period: month,
    totalSales,
    totalSalesAmount: grossPayments,
    totalComission: 0,
    grossPayments,
    netReceived: grossPayments - 10,
    fixedCosts: 20,
    careerPlanInPeriod: null,
    starsInPeriod: 1,
    minimumMonthlySales: 0,
  };
}

const months = [period("2026-12", 4, 800), period("2025-12", 2, 300)];

function profile(role: UserProfile["role"]): UserProfile {
  return { sub: "user_1", email: "user@example.com", role, roles: [role] };
}

function renderChart(props?: { mode?: "admin" | "seller"; sellerId?: string }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SalesDashboardFeature
        mode={props?.mode ?? "admin"}
        sellerId={props?.sellerId ?? "all"}
        displayCurrency="BRL"
      />
    </QueryClientProvider>,
  );
}

describe("sales history chart", () => {
  beforeEach(() => {
    clearSession();
    setSession({ accessToken: "token" });
    setProfile(profile("ADMIN"));
    vi.mocked(fetchSalesDashboard).mockReset();
    vi.mocked(fetchSalesDashboard).mockResolvedValue({
      periods: months,
      summary: { careerPlan: { minimumMonthlySales: 0, monthlyGoalSales: 0 } },
    });
  });

  it("loads every month by default and keeps the metric tabs", async () => {
    renderChart();

    expect(screen.queryByText("Selecione um vendedor.")).not.toBeInTheDocument();

    await waitFor(() => {
      expect(fetchSalesDashboard).toHaveBeenCalledWith(expect.objectContaining({
        displayCurrency: "BRL",
      }));
    });
    const request = vi.mocked(fetchSalesDashboard).mock.calls[0]?.[0];
    expect(request?.sellerId).toBeUndefined();
    expect(request).not.toHaveProperty("from");
    expect(request).not.toHaveProperty("to");

    expect(await screen.findByText("Histórico de clientes vs metas")).toBeInTheDocument();
    expect(screen.getByText("Clientes no mês, metas e estrelas do período")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Bruto" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Líquido" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Custos fixos" })).toBeInTheDocument();
    expect(screen.getByText("Mínima")).toBeInTheDocument();
    expect(screen.getByText("Meta")).toBeInTheDocument();
    expect(screen.getByText("Estrelas")).toBeInTheDocument();
    expect(screen.getByText("dez/2026")).toBeInTheDocument();
    expect(screen.getByText(/2\s*reg\./)).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Bruto" }), { button: 0 });
    expect(screen.getByText("Histórico — Bruto")).toBeInTheDocument();
    expect(screen.getByText("Pagamentos elegíveis do mês (assinaturas só quando pagas)")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Líquido" }), { button: 0 });
    expect(screen.getByText("Histórico — Líquido")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Custos fixos" }), { button: 0 });
    expect(screen.getByText("Histórico — Custos fixos")).toBeInTheDocument();
  });

  it("keeps a selected seller on the same monthly chart", async () => {
    renderChart({ sellerId });

    await waitFor(() => {
      expect(fetchSalesDashboard).toHaveBeenCalledWith(expect.objectContaining({
        sellerId,
      }));
    });
    const request = vi.mocked(fetchSalesDashboard).mock.calls[0]?.[0];
    expect(request).not.toHaveProperty("from");
    expect(request).not.toHaveProperty("to");
    expect(await screen.findByRole("tab", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.queryByText("Selecione um vendedor.")).not.toBeInTheDocument();
  });

  it("loads the seller's own months without asking for a seller", async () => {
    setProfile(profile("SELLER"));
    renderChart({ mode: "seller", sellerId: undefined });

    await waitFor(() => {
      expect(fetchSalesDashboard).toHaveBeenCalled();
    });
    expect(vi.mocked(fetchSalesDashboard).mock.calls[0]?.[0]?.sellerId).toBeUndefined();
    expect(await screen.findByRole("tab", { name: "Clientes" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Custos fixos" })).not.toBeInTheDocument();
  });
});
