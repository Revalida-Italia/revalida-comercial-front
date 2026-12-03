import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar, type CalendarProps } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type DatePickerProps = {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  fromYear?: number;
  toYear?: number;
  disabledDays?: CalendarProps["disabled"];
};

const DatePicker = ({
  id,
  value,
  onChange,
  placeholder = "Selecionar data",
  disabled = false,
  fromYear = new Date().getFullYear() - 1,
  toYear = new Date().getFullYear() + 10,
  disabledDays,
}: DatePickerProps) => {
  const selectedDate = value ? new Date(`${value}T00:00:00`) : undefined;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" className="w-full justify-between font-normal" disabled={disabled}>
          {selectedDate ? format(selectedDate, "dd/MM/yyyy") : placeholder}
          <CalendarIcon className="h-4 w-4 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={(date) => onChange(date ? format(date, "yyyy-MM-dd") : "")}
          captionLayout="dropdown"
          fromYear={fromYear}
          toYear={toYear}
          disabled={disabledDays}
          initialFocus
        />
      </PopoverContent>
    </Popover>
  );
};

export { DatePicker };