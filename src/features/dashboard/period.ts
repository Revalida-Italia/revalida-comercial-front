export const PERIOD_PRESETS = [
  "today",
  "last7",
  "last30",
  "thisMonth",
  "lastMonth",
  "thisYear",
  "custom",
] as const;

export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

export type DateRange = {
  from: string;
  to: string;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const PERIOD_PRESET_LABELS: Record<PeriodPreset, string> = {
  today: "Hoje",
  last7: "Últimos 7 dias",
  last30: "Últimos 30 dias",
  thisMonth: "Este mês",
  lastMonth: "Mês passado",
  thisYear: "Este ano",
  custom: "Personalizado",
};

export function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfDay(now: Date): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function rangeForPreset(preset: Exclude<PeriodPreset, "custom">, now = new Date()): DateRange {
  const today = startOfDay(now);
  if (preset === "today") {
    const day = isoDate(today);
    return { from: day, to: day };
  }
  if (preset === "last7") {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { from: isoDate(start), to: isoDate(today) };
  }
  if (preset === "last30") {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return { from: isoDate(start), to: isoDate(today) };
  }
  if (preset === "thisMonth") {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return { from: isoDate(start), to: isoDate(end) };
  }
  if (preset === "lastMonth") {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const end = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: isoDate(start), to: isoDate(end) };
  }
  return {
    from: isoDate(new Date(today.getFullYear(), 0, 1)),
    to: isoDate(new Date(today.getFullYear(), 11, 31)),
  };
}

export function normalizeDateRange(from: string, to: string): DateRange | null {
  if (!ISO_DATE.test(from) || !ISO_DATE.test(to)) return null;
  if (from <= to) return { from, to };
  return { from: to, to: from };
}

/** The sales APIs reject a period unless both dates are present. */
export function reportPeriodQuery(from?: string | null, to?: string | null): DateRange | undefined {
  const start = from?.trim() ?? "";
  const end = to?.trim() ?? "";
  if (!start || !end) return undefined;
  return normalizeDateRange(start, end) ?? undefined;
}

export function resolveDashboardRange(from: string | null, to: string | null, now = new Date()): DateRange {
  if (from && to) {
    const normalized = normalizeDateRange(from, to);
    if (normalized) return normalized;
  }
  return rangeForPreset("thisMonth", now);
}

export function presetForRange(range: DateRange, now = new Date()): PeriodPreset {
  const presets = ["today", "last7", "last30", "thisMonth", "lastMonth", "thisYear"] as const;
  for (const preset of presets) {
    const candidate = rangeForPreset(preset, now);
    if (candidate.from === range.from && candidate.to === range.to) return preset;
  }
  return "custom";
}
