import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/http";
import { fetchSalesDashboard, listSales } from "./commercialApi";

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

describe("sales period query", () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it("posts from and to in the dashboard body", async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      success: true,
      data: { data: [], summary: { careerPlan: {} } },
    });
    const signal = new AbortController().signal;

    await fetchSalesDashboard({
      sellerId: "11111111-1111-4111-8111-111111111111",
      from: "2026-12-01",
      to: "2026-12-09",
      signal,
    });

    expect(vi.mocked(apiRequest).mock.calls[0]?.slice(1)).toEqual([
      "/sales/dashboard",
      {
        method: "POST",
        body: {
          sellerId: "11111111-1111-4111-8111-111111111111",
          from: "2026-12-01",
          to: "2026-12-09",
        },
        signal,
      },
    ]);
  });

  it("omits a one-sided period and swaps an inverted pair on the sales list", async () => {
    vi.mocked(apiRequest).mockResolvedValue({ sales: [], summary: {} });

    await listSales({ from: "2026-12-01", searchTerm: "ana" });
    expect(vi.mocked(apiRequest).mock.calls[0]?.[1]).toBe("/sales?searchTerm=ana");

    await listSales({ from: "2026-12-09", to: "2026-12-01" });
    expect(vi.mocked(apiRequest).mock.calls[1]?.[1]).toBe("/sales?from=2026-12-01&to=2026-12-09");
  });
});
