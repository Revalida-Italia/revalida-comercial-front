import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { rangeForPreset } from "@/features/dashboard/period";
import { clearSession } from "@/lib/session";
import { fetchDetailedReport } from "@/services/reportsApi";
import { listGatewayFees, listSales } from "@/services/commercialApi";
import Dashboard from "./Dashboard";

vi.mock("@/features/sales-dashboard/SalesDashboardFeature", () => ({
  default: () => null,
}));

vi.mock("@/services/reportsApi", () => ({
  fetchDetailedReport: vi.fn(),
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

const emptyReport = {
  currency: "BRL",
  totals: { sold: 0, received: 0, pending: 0, overdue: 0, commissionPaid: 0, commissionPending: 0 },
  bySeller: [],
  byGateway: [],
  byMonth: [],
  payments: [],
};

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

describe("dashboard period requests", () => {
  beforeEach(() => {
    clearSession();
    vi.mocked(listSales).mockReset();
    vi.mocked(listGatewayFees).mockReset();
    vi.mocked(fetchDetailedReport).mockReset();
    vi.mocked(listGatewayFees).mockResolvedValue([]);
    vi.mocked(listSales).mockResolvedValue({ sales: [], summary: { totalSales: 0, totalAmount: 0 } });
    vi.mocked(fetchDetailedReport).mockResolvedValue(emptyReport);
  });

  it("sends the same calendar dates to the sales list and the detailed report", async () => {
    const month = rangeForPreset("thisMonth");
    renderDashboard();

    await waitFor(() => {
      expect(listSales).toHaveBeenCalled();
      expect(fetchDetailedReport).toHaveBeenCalled();
    });

    const salesCall = vi.mocked(listSales).mock.calls.at(-1)?.[0];
    const reportCall = vi.mocked(fetchDetailedReport).mock.calls.at(-1)?.[0];
    expect(salesCall?.from).toBe(month.from);
    expect(salesCall?.to).toBe(month.to);
    expect(reportCall?.from).toBe(salesCall?.from);
    expect(reportCall?.to).toBe(salesCall?.to);
    expect(salesCall?.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(String(salesCall?.from)).not.toContain("T");

    fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
    const today = rangeForPreset("today");
    await waitFor(() => {
      const nextSales = vi.mocked(listSales).mock.calls.at(-1)?.[0];
      const nextReport = vi.mocked(fetchDetailedReport).mock.calls.at(-1)?.[0];
      expect(nextSales?.from).toBe(today.from);
      expect(nextSales?.to).toBe(today.to);
      expect(nextReport?.from).toBe(today.from);
      expect(nextReport?.to).toBe(today.to);
    });
  });
});
