import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  commissionStatusText,
  isCancelledStatus,
  type CommissionPayView,
} from "@/features/sales/utils/commissionStatus";
import { isIsoDateOnOrBeforeToday, todayIsoDate } from "@/features/sales/utils/paidAt";

export type { CommissionPayView };

type CommissionPayControlProps = {
  commission?: CommissionPayView | null;
  canPayCommission?: boolean;
  isPaying?: boolean;
  onPay?: (paidAt: string) => void;
  onUnmark?: () => void;
};

function endOfToday(): Date {
  const date = new Date();
  date.setHours(23, 59, 59, 999);
  return date;
}

const CommissionPayControl = ({
  commission,
  canPayCommission = false,
  isPaying = false,
  onPay,
  onUnmark,
}: CommissionPayControlProps) => {
  const dateFieldId = useId();
  const [payOpen, setPayOpen] = useState(false);
  const [unmarkOpen, setUnmarkOpen] = useState(false);
  const [paidAt, setPaidAt] = useState(todayIsoDate);
  const year = new Date().getFullYear();
  const dateOk = isIsoDateOnOrBeforeToday(paidAt);

  if (!commission) {
    return null;
  }

  const status = String(commission.status ?? "").toUpperCase();
  const isPaid = status === "PAID";
  const isCancelled = isCancelledStatus(status);
  const showPay = Boolean(canPayCommission && onPay && commission.canPay && !isPaid && !isCancelled);
  const showUnmark = Boolean(canPayCommission && onUnmark && isPaid);

  function openPayDialog() {
    setPaidAt(todayIsoDate());
    setPayOpen(true);
  }

  function confirmPay() {
    if (!isIsoDateOnOrBeforeToday(paidAt)) return;
    setPayOpen(false);
    onPay?.(paidAt);
  }

  return (
    <div className="space-y-1">
      <p className={`text-xs ${isCancelled ? "text-muted-foreground" : "text-foreground"}`}>
        Comissão: {commissionStatusText(commission)}
      </p>
      {showPay && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 px-2 text-[11px]"
          disabled={isPaying}
          onClick={openPayDialog}
        >
          {isPaying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Marcar comissão como paga
        </Button>
      )}
      {showUnmark && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1 px-2 text-[11px]"
          disabled={isPaying}
          onClick={() => setUnmarkOpen(true)}
        >
          {isPaying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          Desmarcar comissão
        </Button>
      )}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Marcar comissão como paga</DialogTitle>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={dateFieldId}>Data do pagamento</Label>
            <DatePicker
              id={dateFieldId}
              value={paidAt}
              onChange={setPaidAt}
              fromYear={year - 10}
              toYear={year}
              disabledDays={{ after: endOfToday() }}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPayOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" disabled={!dateOk || isPaying} onClick={confirmPay}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={unmarkOpen} onOpenChange={setUnmarkOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desmarcar comissão?</AlertDialogTitle>
            <AlertDialogDescription>A comissão volta para pendente.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPaying}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPaying}
              onClick={() => {
                setUnmarkOpen(false);
                onUnmark?.();
              }}
            >
              Confirmar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default CommissionPayControl;
