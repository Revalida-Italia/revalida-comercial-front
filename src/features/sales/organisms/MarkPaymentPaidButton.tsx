import { useState } from "react";
import { CircleCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { t } from "@/i18n";
import { isIsoDateOnOrBeforeToday, todayIsoDate } from "@/features/sales/utils/paidAt";

type MarkPaymentPaidButtonProps = {
  disabled?: boolean;
  pending?: boolean;
  className?: string;
  onConfirm: (paidAt: string) => void;
};

const DATE_FIELD_ID = "mark-paid-date";

function endOfToday(): Date {
  const date = new Date();
  date.setHours(23, 59, 59, 999);
  return date;
}

const MarkPaymentPaidButton = ({
  disabled = false,
  pending = false,
  className,
  onConfirm,
}: MarkPaymentPaidButtonProps) => {
  const [open, setOpen] = useState(false);
  const [paidAt, setPaidAt] = useState(todayIsoDate);
  const year = new Date().getFullYear();
  const dateOk = isIsoDateOnOrBeforeToday(paidAt);

  function openDialog() {
    setPaidAt(todayIsoDate());
    setOpen(true);
  }

  function confirm() {
    if (!isIsoDateOnOrBeforeToday(paidAt)) return;
    setOpen(false);
    onConfirm(paidAt);
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        className={className}
        disabled={disabled || pending}
        onClick={openDialog}
      >
        {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CircleCheck className="h-3.5 w-3.5" />}
        {t("sales.markPaid.action")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("sales.markPaid.title")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={DATE_FIELD_ID}>{t("sales.markPaid.date")}</Label>
            <DatePicker
              id={DATE_FIELD_ID}
              value={paidAt}
              onChange={setPaidAt}
              fromYear={year - 10}
              toYear={year}
              disabledDays={{ after: endOfToday() }}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="button" disabled={!dateOk || pending} onClick={confirm}>
              {t("sales.markPaid.confirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MarkPaymentPaidButton;
