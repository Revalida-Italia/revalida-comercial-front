import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AppSidebar from "@/components/AppSidebar";
import { clearSession, setProfile, setSession, type UserProfile } from "@/lib/session";
import { homePathForRole } from "@/services/usersApi";

vi.mock("@/services/authApi", () => ({
  resolveProfile: vi.fn(async () => null),
  updateProfileName: vi.fn(),
}));

function profile(role: string): UserProfile {
  return {
    sub: "user_1",
    email: `${role.toLowerCase()}@example.com`,
    role,
    roles: [role],
  };
}

function renderSidebar(role: string) {
  setSession({ accessToken: "token" });
  setProfile(profile(role));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppSidebar />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("unified dashboard navigation", () => {
  afterEach(() => {
    clearSession();
  });

  it("keeps a single Dashboard entry for admins", () => {
    renderSidebar("ADMIN");
    expect(screen.getAllByRole("button", { name: "Dashboard" })).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Usuarios" })).toBeInTheDocument();
    expect(homePathForRole("ADMIN")).toBe("/dashboard");
  });

  it("keeps the seller on their own dashboard", () => {
    renderSidebar("SELLER");
    expect(screen.getAllByRole("button", { name: "Dashboard" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Usuarios" })).not.toBeInTheDocument();
    expect(homePathForRole("SELLER")).toBe("/dashboard");
  });
});
