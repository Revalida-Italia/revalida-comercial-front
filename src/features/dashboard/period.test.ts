import { describe, expect, it } from "vitest";
import { presetForRange, rangeForPreset, reportPeriodQuery, resolveDashboardRange } from "./period";

const now = new Date(2026, 11, 9);

describe("dashboard period", () => {
  it("builds the preset ranges from a fixed day", () => {
    expect(rangeForPreset("today", now)).toEqual({ from: "2026-12-09", to: "2026-12-09" });
    expect(rangeForPreset("last7", now)).toEqual({ from: "2026-12-03", to: "2026-12-09" });
    expect(rangeForPreset("last30", now)).toEqual({ from: "2026-11-10", to: "2026-12-09" });
    expect(rangeForPreset("thisMonth", now)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(rangeForPreset("lastMonth", now)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(rangeForPreset("thisYear", now)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
  });

  it("reads a custom range from the query and swaps an inverted pair", () => {
    expect(resolveDashboardRange("2026-01-02", "2026-03-04", now)).toEqual({
      from: "2026-01-02",
      to: "2026-03-04",
    });
    expect(resolveDashboardRange("2026-03-04", "2026-01-02", now)).toEqual({
      from: "2026-01-02",
      to: "2026-03-04",
    });
    expect(resolveDashboardRange(null, null, now)).toEqual(rangeForPreset("thisMonth", now));
    expect(presetForRange({ from: "2026-04-01", to: "2026-04-18" }, now)).toBe("custom");
    expect(presetForRange(rangeForPreset("last7", now), now)).toBe("last7");
  });

  it("sends a period only when both dates are present", () => {
    expect(reportPeriodQuery("2026-12-09", "2026-12-01")).toEqual({ from: "2026-12-01", to: "2026-12-09" });
    expect(reportPeriodQuery("2026-12-01", undefined)).toBeUndefined();
    expect(reportPeriodQuery(undefined, undefined)).toBeUndefined();
    expect(reportPeriodQuery("ontem", "2026-12-09")).toBeUndefined();
  });
});
