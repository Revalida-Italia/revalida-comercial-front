import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { rangeForPreset } from "@/features/dashboard/period";
import { apiRequest } from "@/lib/http";
import { clearSession } from "@/lib/session";
import { listGatewayFees, listSales } from "@/services/commercialApi";
import Dashboard from "./Dashboard";

vi.mock("@/features/sales-dashboard/SalesDashboardFeature", () => ({
  default: () => null,
}));

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/services/commercialApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/commercialApi")>("@/services/commercialApi");
  return {
    ...actual,
    listSales: vi.fn(),
    listAsaasDuplicates: vi.fn(),
    listGatewayFees: vi.fn(),
  };
});

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <Dashboard />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

function requestedDetailedReport() {
  return vi.mocked(apiRequest).mock.calls.some((call) => String(call[1]).includes("/sales/reports/detailed"));
}

describe("dashboard period requests", () => {
  beforeEach(() => {
    clearSession();
    vi.mocked(listSales).mockReset();
    vi.mocked(listGatewayFees).mockReset();
    vi.mocked(apiRequest).mockReset();
    vi.mocked(listGatewayFees).mockResolvedValue([]);
    vi.mocked(listSales).mockResolvedValue({ sales: [], summary: { totalSales: 0, totalAmount: 0 } });
  });

  it("sends calendar dates to the sales list and does not load a period report", async () => {
    const month = rangeForPreset("thisMonth");
    renderDashboard();

    await waitFor(() => {
      expect(listSales).toHaveBeenCalled();
    });

    const salesCall = vi.mocked(listSales).mock.calls.at(-1)?.[0];
    expect(salesCall?.from).toBe(month.from);
    expect(salesCall?.to).toBe(month.to);
    expect(salesCall?.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(String(salesCall?.from)).not.toContain("T");
    expect(screen.queryByRole("heading", { name: "Relatório do período" })).not.toBeInTheDocument();
    expect(requestedDetailedReport()).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
    const today = rangeForPreset("today");
    await waitFor(() => {
      const nextSales = vi.mocked(listSales).mock.calls.at(-1)?.[0];
      expect(nextSales?.from).toBe(today.from);
      expect(nextSales?.to).toBe(today.to);
    });
    expect(screen.queryByRole("heading", { name: "Relatório do período" })).not.toBeInTheDocument();
    expect(requestedDetailedReport()).toBe(false);
  });
});
