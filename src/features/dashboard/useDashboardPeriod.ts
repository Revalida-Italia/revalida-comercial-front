import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useDebounce } from "use-debounce";
import {
  normalizeDateRange,
  presetForRange,
  rangeForPreset,
  resolveDashboardRange,
  type DateRange,
  type PeriodPreset,
} from "./period";

export function useDashboardPeriod() {
  const [params, setParams] = useSearchParams();
  const fromParam = params.get("from");
  const toParam = params.get("to");
  const range = useMemo(() => resolveDashboardRange(fromParam, toParam), [fromParam, toParam]);
  const preset = useMemo(() => presetForRange(range), [range]);

  useEffect(() => {
    if (fromParam === range.from && toParam === range.to) return;
    const next = new URLSearchParams(params);
    next.set("from", range.from);
    next.set("to", range.to);
    setParams(next, { replace: true });
  }, [fromParam, toParam, params, range.from, range.to, setParams]);

  const [debouncedFrom] = useDebounce(range.from, 300);
  const [debouncedTo] = useDebounce(range.to, 300);

  const setRange = useCallback((nextRange: DateRange) => {
    const normalized = normalizeDateRange(nextRange.from, nextRange.to);
    if (!normalized) return;
    if (normalized.from === range.from && normalized.to === range.to) return;
    const next = new URLSearchParams(params);
    next.set("from", normalized.from);
    next.set("to", normalized.to);
    setParams(next);
  }, [params, range.from, range.to, setParams]);

  const selectPreset = useCallback((nextPreset: Exclude<PeriodPreset, "custom">) => {
    setRange(rangeForPreset(nextPreset));
  }, [setRange]);

  return {
    range,
    preset,
    debouncedFrom,
    debouncedTo,
    selectPreset,
    setRange,
  };
}
