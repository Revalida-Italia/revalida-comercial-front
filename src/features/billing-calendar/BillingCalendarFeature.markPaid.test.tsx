import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setProfile } from "@/lib/session";
import { apiRequest } from "@/lib/http";
import { listUsers } from "@/services/usersApi";
import type { BillingCalendarEvent } from "./types";
import BillingCalendarFeature from "./BillingCalendarFeature";

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

vi.mock("@/services/usersApi", () => ({
  listUsers: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({
    id,
    value,
    onChange,
  }: {
    id?: string;
    value?: string;
    onChange: (value: string) => void;
  }) => (
    <input
      id={id}
      type="date"
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

const now = new Date();
const month = now.getMonth() + 1;
const year = now.getFullYear();
const dayKey = `${year}-${String(month).padStart(2, "0")}-15`;

function pendingEvent(): BillingCalendarEvent {
  return {
    instanceId: "pay_1",
    paymentId: "pay_1",
    saleId: "sale_1",
    title: "Parcela aberta",
    amount: 2000,
    scheduledDate: dayKey,
    status: "PENDING",
  };
}

function renderFeature() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BillingCalendarFeature />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  setProfile({ sub: "admin-1", email: "a@example.com", name: "Admin", role: "ADMIN", roles: ["ADMIN"] });
  vi.mocked(listUsers).mockResolvedValue([]);
  vi.mocked(apiRequest).mockImplementation(async (_base, path, options) => {
    if (options?.method === "PATCH") {
      return {
        success: true,
        data: { payment: { id: "pay_1", saleId: "sale_1", status: "PAID" } },
      };
    }
    if (String(path).includes("/monthly")) {
      return {
        month,
        year,
        paymentTypes: ["SUBSCRIPTION"],
        totalAmount: 2000,
        totals: {
          paidCount: 0,
          pendingCount: 1,
          overdueCount: 0,
          paidAmount: 0,
          pendingAmount: 2000,
          overdueAmount: 0,
        },
        events: [pendingEvent()],
        dailyTotals: [],
      };
    }
    return { data: [] };
  });
});

describe("mark payment as paid", () => {
  it("sends the chosen date", async () => {
    renderFeature();

    fireEvent.click(await screen.findByRole("button", { name: "Parcela aberta" }));
    fireEvent.click(await screen.findByRole("button", { name: "Marcar como pago" }));

    const date = screen.getByLabelText("Data do pagamento");
    fireEvent.change(date, { target: { value: "2020-01-15" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => {
      const patch = vi.mocked(apiRequest).mock.calls.find((call) => call[2]?.method === "PATCH");
      expect(patch?.[1]).toBe("/sales/sale_1/payments/pay_1");
      expect(patch?.[2]?.body).toEqual({ status: "PAID", paidAt: "2020-01-15" });
    });
  });

  it("does not send a future date", async () => {
    renderFeature();

    fireEvent.click(await screen.findByRole("button", { name: "Parcela aberta" }));
    fireEvent.click(await screen.findByRole("button", { name: "Marcar como pago" }));

    fireEvent.change(screen.getByLabelText("Data do pagamento"), { target: { value: "2999-01-01" } });
    const confirm = screen.getByRole("button", { name: "Confirmar" });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);

    expect(vi.mocked(apiRequest).mock.calls.some((call) => call[2]?.method === "PATCH")).toBe(false);
  });
});