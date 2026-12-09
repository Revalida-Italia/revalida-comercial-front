import { useMemo, useState } from "react";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  PERIOD_PRESETS,
  PERIOD_PRESET_LABELS,
  isoDate,
  type DateRange,
  type PeriodPreset,
} from "./period";

type PeriodSelectorProps = {
  preset: PeriodPreset;
  range: DateRange;
  onPreset: (preset: Exclude<PeriodPreset, "custom">) => void;
  onRange: (range: DateRange) => void;
};

function dateFromIso(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  return new Date(`${value}T00:00:00`);
}

const PeriodSelector = ({ preset, range, onPreset, onRange }: PeriodSelectorProps) => {
  const [open, setOpen] = useState(false);
  const selected = useMemo(() => ({
    from: dateFromIso(range.from),
    to: dateFromIso(range.to),
  }), [range.from, range.to]);
  const year = new Date().getFullYear();

  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Período">
      {PERIOD_PRESETS.filter((item) => item !== "custom").map((item) => (
        <Button
          key={item}
          type="button"
          size="sm"
          variant={preset === item ? "default" : "outline"}
          className={cn("h-8 px-2.5 text-xs", preset === item && "bg-[#0c3559] text-white hover:bg-[#0a2c4a]")}
          aria-pressed={preset === item}
          onClick={() => onPreset(item)}
        >
          {PERIOD_PRESET_LABELS[item]}
        </Button>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            size="sm"
            variant={preset === "custom" ? "default" : "outline"}
            className={cn("h-8 gap-1.5 px-2.5 text-xs", preset === "custom" && "bg-[#0c3559] text-white hover:bg-[#0a2c4a]")}
            aria-pressed={preset === "custom"}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
            {PERIOD_PRESET_LABELS.custom}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="range"
            selected={selected}
            onSelect={(next) => {
              if (!next?.from || !next.to) return;
              onRange({ from: isoDate(next.from), to: isoDate(next.to) });
              setOpen(false);
            }}
            numberOfMonths={2}
            captionLayout="dropdown"
            fromYear={year - 10}
            toYear={year + 2}
            defaultMonth={selected.from}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
};

export default PeriodSelector;
