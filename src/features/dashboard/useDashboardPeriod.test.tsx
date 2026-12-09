import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { rangeForPreset } from "./period";
import { useDashboardPeriod } from "./useDashboardPeriod";

function Probe() {
  const { range, selectPreset } = useDashboardPeriod();
  const navigate = useNavigate();
  return (
    <>
      <p>{`${range.from}|${range.to}`}</p>
      <button type="button" onClick={() => selectPreset("today")}>Hoje</button>
      <button type="button" onClick={() => navigate(-1)}>Voltar</button>
    </>
  );
}

describe("dashboard period history", () => {
  it("pushes a user period change so Back restores the previous range", () => {
    const month = rangeForPreset("thisMonth");
    const today = rangeForPreset("today");

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Probe />
      </MemoryRouter>,
    );

    expect(screen.getByText(`${month.from}|${month.to}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hoje" }));
    expect(screen.getByText(`${today.from}|${today.to}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText(`${month.from}|${month.to}`)).toBeInTheDocument();
  });
});
