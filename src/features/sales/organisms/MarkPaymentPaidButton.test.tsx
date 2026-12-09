import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import MarkPaymentPaidButton from "./MarkPaymentPaidButton";

it("lets the operator choose a past day in the calendar before confirming", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 9, 12));
  try {
    const confirm = vi.fn();
    render(<MarkPaymentPaidButton onConfirm={confirm} />);
    fireEvent.click(screen.getByRole("button", { name: "Marcar como pago" }));
    const picker = screen.getByLabelText("Data do pagamento");
    expect(picker).toHaveTextContent("09/12/2026");
    fireEvent.click(picker);
    fireEvent.click(within(screen.getByRole("grid")).getByText("7"));
    expect(picker).toHaveTextContent("07/12/2026");
    expect(confirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));
    expect(confirm).toHaveBeenCalledWith("2026-12-07");
  } finally {
    vi.useRealTimers();
  }
});
