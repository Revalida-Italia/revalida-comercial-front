import { describe, expect, it } from "vitest";
import { resolveSoldAt } from "./soldAt";

describe("resolveSoldAt", () => {
  const afternoonUtc = new Date("2026-12-16T15:00:00.000Z");
  const stillPreviousDayInSaoPaulo = new Date("2026-12-16T01:30:00.000Z");

  it("keeps the date the seller chose", () => {
    expect(resolveSoldAt("2026-12-13", afternoonUtc)).toBe("2026-12-13");
    expect(resolveSoldAt("2026-12-13T03:00:00.000Z", afternoonUtc)).toBe("2026-12-13");
  });

  it("uses today in São Paulo when the date is missing or invalid", () => {
    expect(resolveSoldAt("", afternoonUtc)).toBe("2026-12-16");
    expect(resolveSoldAt(null, afternoonUtc)).toBe("2026-12-16");
    expect(resolveSoldAt(undefined, afternoonUtc)).toBe("2026-12-16");
    expect(resolveSoldAt("13/12/2026", afternoonUtc)).toBe("2026-12-16");
    expect(resolveSoldAt("2026-13-40", afternoonUtc)).toBe("2026-12-16");
  });

  it("does not treat a UTC morning as the next calendar day in São Paulo", () => {
    expect(resolveSoldAt("", stillPreviousDayInSaoPaulo)).toBe("2026-12-15");
  });
});
