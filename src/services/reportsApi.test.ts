import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "@/lib/http";
import { fetchDetailedReport } from "./reportsApi";

vi.mock("@/lib/http", () => ({
  apiRequest: vi.fn(),
}));

describe("fetchDetailedReport", () => {
  beforeEach(() => {
    vi.mocked(apiRequest).mockReset();
  });

  it("calls the detailed report route with the period and seller", async () => {
    vi.mocked(apiRequest).mockResolvedValue({
      totals: { sold: 10, received: 0, pending: 0, overdue: 0, commissionPaid: 0, commissionPending: 0 },
      payments: [],
    });

    const signal = new AbortController().signal;
    const sellerId = "11111111-1111-4111-8111-111111111111";
    const report = await fetchDetailedReport({
      from: "2026-12-01",
      to: "2026-12-09",
      sellerId,
      signal,
    });

    expect(vi.mocked(apiRequest).mock.calls[0]?.slice(1)).toEqual([
      `/sales/reports/detailed?from=2026-12-01&to=2026-12-09&sellerId=${sellerId}`,
      { signal },
    ]);
    expect(report.totals.sold).toBe(10);
  });
});
