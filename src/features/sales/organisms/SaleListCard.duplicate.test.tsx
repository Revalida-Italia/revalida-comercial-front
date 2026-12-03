import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { clearSession, setProfile, setSession, type UserProfile } from "@/lib/session";
import type { SaleRecord } from "@/services/commercialApi";
import SaleListCard from "./SaleListCard";

function seller(): UserProfile {
  return { sub: "user_1", email: "seller@example.com", role: "SELLER", roles: ["SELLER"] };
}

function sale(): SaleRecord {
  return {
    id: "sale_ana",
    sellerId: "seller_1",
    currency: "BRL",
    status: "PENDING",
    asaasSubscriptionId: "sub_a",
    createdAt: "2026-10-01T12:00:00.000Z",
    updatedAt: "2026-10-01T12:00:00.000Z",
    clients: [{
      id: "client_1",
      saleId: "sale_ana",
      nameCiphertext: "Ana Carolina",
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
    }],
    items: [{
      id: "item_1",
      saleId: "sale_ana",
      productId: "prod_1",
      releaseDate: "2026-10-01",
      createdAt: "2026-10-01T12:00:00.000Z",
      updatedAt: "2026-10-01T12:00:00.000Z",
      product: { id: "prod_1", name: "Curso Start" },
    }],
    payments: [],
    commissions: [],
  };
}

function renderCard(duplicateSubscription = false) {
  setSession({ accessToken: "token" });
  setProfile(seller());
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SaleListCard sale={sale()} duplicateSubscription={duplicateSubscription} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("sale list duplicate subscription badge", () => {
  afterEach(() => {
    clearSession();
  });

  it("shows a short action on a sale with a duplicate subscription", () => {
    renderCard(true);
    expect(screen.getByText("Conferir assinatura")).toBeInTheDocument();
  });

  it("leaves the row unmarked when the sale is not a duplicate", () => {
    renderCard(false);
    expect(screen.queryByText("Conferir assinatura")).toBeNull();
  });
});
