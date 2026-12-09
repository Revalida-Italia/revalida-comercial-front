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
const SAO_PAULO = "America/Sao_Paulo";

type CivilDate = {
  year: number;
  month: number;
  day: number;
};

function formatCivil(date: CivilDate): string {
  return `${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

/** Calendar day in America/Sao_Paulo. Presets use this, never an ISO timestamp. */
export function saoPauloCivilDate(now = new Date()): CivilDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SAO_PAULO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const read = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
}

function addCivilDays(date: CivilDate, days: number): CivilDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return { year: shifted.getUTCFullYear(), month: shifted.getUTCMonth() + 1, day: shifted.getUTCDate() };
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export const PERIOD_PRESET_LABELS: Record<PeriodPreset, string> = {
  today: "Hoje",
  last7: "Últimos 7 dias",
  last30: "Últimos 30 dias",
  thisMonth: "Este mês",
  lastMonth: "Mês passado",
  thisYear: "Este ano",
  custom: "Personalizado",
};

/** Day shown on a calendar cell, as YYYY-MM-DD, without a time or zone. */
export function isoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function rangeForPreset(preset: Exclude<PeriodPreset, "custom">, now = new Date()): DateRange {
  const today = saoPauloCivilDate(now);
  const todayIso = formatCivil(today);
  if (preset === "today") return { from: todayIso, to: todayIso };
  if (preset === "last7") return { from: formatCivil(addCivilDays(today, -6)), to: todayIso };
  if (preset === "last30") return { from: formatCivil(addCivilDays(today, -29)), to: todayIso };
  if (preset === "thisMonth") {
    return {
      from: formatCivil({ ...today, day: 1 }),
      to: formatCivil({ ...today, day: lastDayOfMonth(today.year, today.month) }),
    };
  }
  if (preset === "lastMonth") {
    const month = today.month === 1 ? 12 : today.month - 1;
    const year = today.month === 1 ? today.year - 1 : today.year;
    return {
      from: formatCivil({ year, month, day: 1 }),
      to: formatCivil({ year, month, day: lastDayOfMonth(year, month) }),
    };
  }
  return {
    from: formatCivil({ year: today.year, month: 1, day: 1 }),
    to: formatCivil({ year: today.year, month: 12, day: 31 }),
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
