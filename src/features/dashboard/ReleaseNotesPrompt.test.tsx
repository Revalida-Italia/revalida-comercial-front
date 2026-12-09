import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { clearSession, setProfile, setSession, type UserProfile } from "@/lib/session";
import { listAsaasDuplicates, listGatewayFees, listSales } from "@/services/commercialApi";
import Dashboard from "@/pages/Dashboard";
import ReleaseNotesPrompt from "./ReleaseNotesPrompt";
import { dismissRelease, isReleaseDismissed, RELEASE_NOTES_VERSION } from "./releaseNotes";

vi.mock("@/features/sales-dashboard/SalesDashboardFeature", () => ({
  default: () => null,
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

vi.mock("@/services/usersApi", async () => {
  const actual = await vi.importActual<typeof import("@/services/usersApi")>("@/services/usersApi");
  return {
    ...actual,
    listUsers: vi.fn().mockResolvedValue([]),
    searchUsers: vi.fn().mockResolvedValue([]),
  };
});

function profile(role: UserProfile["role"]): UserProfile {
  return { sub: "user_1", email: "user@example.com", role, roles: [role] };
}

function renderPrompt() {
  return render(<ReleaseNotesPrompt />);
}

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter>
          <Dashboard />
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe("release notes", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSession();
    setSession({ accessToken: "token" });
    vi.mocked(listGatewayFees).mockResolvedValue([]);
    vi.mocked(listAsaasDuplicates).mockResolvedValue([]);
    vi.mocked(listSales).mockResolvedValue({ sales: [], summary: { totalSales: 0, totalAmount: 0 } });
  });

  it("opens for an admin on the dashboard and stays hidden for a seller", () => {
    setProfile(profile("ADMIN"));
    const adminView = renderDashboard();
    const dialog = screen.getByRole("dialog", { name: "Novidades da atualização — Sprint 07/12" });
    expect(dialog.className).toContain("max-h-[85vh]");
    expect(dialog.className).toContain("flex-col");
    expect(dialog.querySelector(".overflow-y-auto")).not.toBeNull();
    expect(screen.getByText("Sprint 07/12")).toBeInTheDocument();
    expect(screen.getByText("Integração AppMax e ajustes recentes")).toBeInTheDocument();
    expect(screen.getByText("Dashboard unificada")).toBeInTheDocument();
    expect(screen.getByText("Integração com AppMax")).toBeInTheDocument();
    expect(screen.getByText("Baixa e desmarcação de comissão")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Não exibir novamente" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Novidades", hidden: true })).toBeInTheDocument();
    adminView.unmount();

    setProfile(profile("SELLER"));
    renderDashboard();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Novidades" })).not.toBeInTheDocument();
  });

  it("closes for this visit without remembering the choice", () => {
    setProfile(profile("ADMIN"));
    const firstVisit = renderPrompt();

    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(window.localStorage.getItem("sales-flow.release-notes.dismissed")).toBeNull();

    firstVisit.unmount();
    renderPrompt();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("remembers a version when the admin chooses not to see it again", () => {
    setProfile(profile("ADMIN"));
    const firstVisit = renderPrompt();

    fireEvent.click(screen.getByRole("button", { name: "Não exibir novamente" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(isReleaseDismissed(RELEASE_NOTES_VERSION)).toBe(true);
    expect(isReleaseDismissed("2027-01-01-next-sprint")).toBe(false);

    firstVisit.unmount();
    renderPrompt();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Novidades" }));
    expect(screen.getByRole("dialog", { name: "Novidades da atualização — Sprint 07/12" })).toBeInTheDocument();
    expect(isReleaseDismissed(RELEASE_NOTES_VERSION)).toBe(true);
  });

  it("treats another version as new after the current one was dismissed", () => {
    dismissRelease(RELEASE_NOTES_VERSION);
    expect(isReleaseDismissed(RELEASE_NOTES_VERSION)).toBe(true);
    expect(isReleaseDismissed("next-sprint")).toBe(false);
  });
});
