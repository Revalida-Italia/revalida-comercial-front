import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PeriodSelector from "@/features/dashboard/PeriodSelector";
import { Calendar } from "./calendar";

describe("calendar locale", () => {
  it("shows the custom period calendar in Portuguese", () => {
    render(
      <Calendar mode="single" defaultMonth={new Date(2026, 11, 1)} />,
    );
    expect(screen.getByText(/dezembro/i)).toBeInTheDocument();
    expect(screen.queryByText(/December/)).not.toBeInTheDocument();
  });

  it("opens the period picker in Portuguese", () => {
    render(
      <PeriodSelector
        preset="thisMonth"
        range={{ from: "2026-12-01", to: "2026-12-31" }}
        onPreset={() => undefined}
        onRange={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Personalizado" }));
    expect(screen.getAllByRole("option", { name: /dezembro/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("option", { name: "December" })).not.toBeInTheDocument();
  });
});
