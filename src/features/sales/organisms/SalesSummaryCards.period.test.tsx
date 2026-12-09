import { fireEvent, render, screen } from "@testing-library/react";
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
    <TooltipProvider delayDuration={0}>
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
      <TooltipProvider delayDuration={0}>
        <SalesSummaryCards summary={summary} period="custom" />
      </TooltipProvider>,
    );
    expect(screen.getByText("Bruto no período")).toBeInTheDocument();
    expect(screen.getByText("Comissão no período")).toBeInTheDocument();
  });

  it("follows the period in the calculation tooltip and keeps the sales count", async () => {
    renderCards("today");

    expect(screen.getByText("2")).toBeInTheDocument();
    fireEvent.focus(screen.getByRole("button", { name: "Como calculamos Bruto de hoje" }));
    const todayTip = await screen.findByRole("tooltip");
    expect(todayTip).toHaveTextContent("vendas de hoje");
    expect(todayTip).not.toHaveTextContent("do mês");
    fireEvent.blur(screen.getByRole("button", { name: "Como calculamos Bruto de hoje" }));

    fireEvent.focus(screen.getByRole("button", { name: "Como calculamos Vendas" }));
    const salesTip = await screen.findByRole("tooltip");
    expect(salesTip).toHaveTextContent("vendas de hoje");
    expect(screen.getByText("2")).toBeInTheDocument();
  });
});
