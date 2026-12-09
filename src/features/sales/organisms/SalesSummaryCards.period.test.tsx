import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { SalesSummary } from "@/services/commercialApi";
import SalesSummaryCards from "./SalesSummaryCards";

const summary: SalesSummary = {
  totalSales: 2,
  totalAmount: 100,
  grossPaymentsThisMonth: 80,
  netReceivedThisMonth: 70,
  comission: 10,
  comissionFuture: 5,
};

function renderCards(period?: "today" | "custom" | "thisMonth") {
  return render(
    <TooltipProvider>
      <SalesSummaryCards summary={summary} period={period} />
    </TooltipProvider>,
  );
}

describe("sales summary period labels", () => {
  it("keeps the month wording when no period is selected", () => {
    renderCards();
    expect(screen.getByText("Bruto do mês")).toBeInTheDocument();
    expect(screen.getByText("Recebido líquido do mês")).toBeInTheDocument();
    expect(screen.getByText("Comissão do mês")).toBeInTheDocument();
  });

  it("names the selected period", () => {
    const { rerender } = renderCards("today");
    expect(screen.getByText("Bruto de hoje")).toBeInTheDocument();
    expect(screen.getByText("Valor total de hoje")).toBeInTheDocument();
    expect(screen.queryByText("Bruto do mês")).not.toBeInTheDocument();

    rerender(
      <TooltipProvider>
        <SalesSummaryCards summary={summary} period="custom" />
      </TooltipProvider>,
    );
    expect(screen.getByText("Bruto no período")).toBeInTheDocument();
    expect(screen.getByText("Comissão no período")).toBeInTheDocument();
  });
});
