import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { EMPTY_PAYMENT } from "../constants";
import type { SalePaymentDraft } from "../types";
import PaymentsStep from "./PaymentsStep";

const fees = [
  { gateway: "WISE", paymentOptions: [{ paymentType: "FULL_PAYMENT", feeRate: 0 }] },
  { gateway: "ASAAS", paymentOptions: [{ paymentType: "SUBSCRIPTION", feeRate: 17 }, { paymentType: "FULL_PAYMENT", feeRate: 1 }] },
];

function payment(overrides: Partial<SalePaymentDraft> = {}): SalePaymentDraft {
  return { ...EMPTY_PAYMENT, ...overrides };
}

function renderStep(payments: SalePaymentDraft[], asaasNewSalesEnabled = false) {
  return render(
    <PaymentsStep
      payments={payments}
      gatewayFees={fees}
      gatewayFeesLoading={false}
      canGoNext
      isEditMode={payments.some((item) => Boolean(item.id))}
      asaasNewSalesEnabled={asaasNewSalesEnabled}
      onUpdatePayment={vi.fn()}
      onSetPaymentGateway={vi.fn()}
      onAddPayment={vi.fn()}
      onRemovePayment={vi.fn()}
      onBack={vi.fn()}
      onNext={vi.fn()}
      getFeeRate={() => 0}
      paymentGrossValue={() => 0}
    />,
  );
}

function card(name: string): HTMLElement {
  const root = screen.getByText(name).closest("div.rounded-lg");
  if (!root) throw new Error(`Card ${name} was not found`);
  return root as HTMLElement;
}

function openGateway(name: string) {
  const trigger = within(card(name)).getAllByRole("combobox")[0];
  fireEvent.pointerDown(trigger, { pointerId: 1, button: 0, pointerType: "mouse" });
  fireEvent.click(trigger);
}

beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture ??= () => false;
  HTMLElement.prototype.setPointerCapture ??= () => {};
  HTMLElement.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView = vi.fn();
});

describe("PaymentsStep Asaas gateway", () => {
  it("does not offer Asaas on a new payment, and says so", () => {
    renderStep([payment()]);

    expect(screen.getByText("Asaas indisponível para novas vendas")).toBeInTheDocument();
    openGateway("Pagamento 1");
    expect(screen.getByRole("option", { name: "WISE" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "ASAAS" })).not.toBeInTheDocument();
  });

  it("offers Asaas on a new payment when the flag is on", () => {
    renderStep([payment()], true);

    expect(screen.queryByText("Asaas indisponível para novas vendas")).not.toBeInTheDocument();
    openGateway("Pagamento 1");
    expect(screen.getByRole("option", { name: "ASAAS" })).toBeInTheDocument();
  });

  it("keeps Asaas on a payment that already uses it, and blocks it on a payment added now", () => {
    renderStep([
      payment({
        id: "pay-1",
        gateway: "ASAAS",
        loadedGateway: "ASAAS",
        paymentType: "SUBSCRIPTION",
        amount: "3000",
        totalInstallments: "5",
      }),
      payment(),
    ]);

    expect(screen.getByText("Asaas indisponível para novas vendas")).toBeInTheDocument();
    expect(within(card("Pagamento 1")).getAllByRole("combobox")[0]).toHaveTextContent("ASAAS");

    openGateway("Pagamento 1");
    expect(screen.getByRole("option", { name: "ASAAS" })).toBeInTheDocument();

    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    openGateway("Pagamento 2");
    expect(screen.queryByRole("option", { name: "ASAAS" })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "WISE" })).toBeInTheDocument();
  });
});
