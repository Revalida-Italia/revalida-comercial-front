import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ExternalLink, Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DEFAULT_SUBSCRIPTION_CYCLE,
  MAX_INSTALLMENTS,
} from "@/features/new-sale/constants";
import type { SalePaymentDraft } from "@/features/new-sale/types";
import type { AssinaturaClientDraft } from "@/features/sales/utils/paymentLink";
import AsaasPaymentConfigForm from "@/features/sales/molecules/AsaasPaymentConfigForm";
import AssinaturaClientFields from "@/features/sales/molecules/AssinaturaClientFields";
import {
  createEmptyAsaasPaymentDraft,
  createEmptyAssinaturaClientDraft,
  getDefaultPaymentWithoutLink,
  isValidAssinaturaClientDraft,
  saleClientToDraft,
  salePaymentToDraft,
} from "@/features/sales/utils/paymentLink";
import { t } from "@/i18n";
import {
  createAsaasPaymentLinkForSale,
  getSaleById,
  listGatewayFees,
  type BillingType,
  type SaleRecord,
} from "@/services/commercialApi";

type CreatePaymentLinkDialogProps = {
  sale: SaleRecord;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function parsePaymentAmount(value: string): number {
  const normalized = value.trim().replace(",", ".");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isValidAsaasPaymentDraft(payment: SalePaymentDraft): payment is SalePaymentDraft & { billingType: BillingType } {
  const amountOk = parsePaymentAmount(payment.amount) > 0;
  const baseOk = Boolean(
    payment.gateway === "ASAAS"
    && payment.paymentType
    && payment.dueDate
    && payment.billingType
    && amountOk,
  );

  if (!baseOk) {
    return false;
  }

  if (["INSTALLMENT", "SUBSCRIPTION"].includes(payment.paymentType)) {
    const installments = Number(payment.totalInstallments);
    return Number.isInteger(installments) && installments >= 1 && installments <= MAX_INSTALLMENTS;
  }

  return true;
}

const CreatePaymentLinkDialog = ({ sale, open, onOpenChange }: CreatePaymentLinkDialogProps) => {
  const queryClient = useQueryClient();

  const saleQuery = useQuery({
    queryKey: ["sale", sale.id],
    queryFn: () => getSaleById(sale.id),
    enabled: open,
  });

  const gatewayFeesQuery = useQuery({
    queryKey: ["gateway-fees"],
    queryFn: () => listGatewayFees(),
    enabled: open,
  });

  const saleData = saleQuery.data ?? sale;
  const targetPayment = getDefaultPaymentWithoutLink(saleData.payments ?? []);

  const [paymentDraft, setPaymentDraft] = useState<SalePaymentDraft>(createEmptyAsaasPaymentDraft());
  const [clientDraft, setClientDraft] = useState<AssinaturaClientDraft>(createEmptyAssinaturaClientDraft());
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const initializedForOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setGeneratedLink(null);
      initializedForOpenRef.current = false;
      return;
    }

    if (initializedForOpenRef.current || saleQuery.isLoading) {
      return;
    }

    const currentSale = saleQuery.data ?? sale;
    const payment = getDefaultPaymentWithoutLink(currentSale.payments ?? []);

    if (payment) {
      const draft = salePaymentToDraft(payment);
      setPaymentDraft({
        ...draft,
        gateway: "ASAAS",
        paymentType: draft.paymentType || "FULL_PAYMENT",
      });
    } else {
      setPaymentDraft({
        ...createEmptyAsaasPaymentDraft(),
        paymentType: "FULL_PAYMENT",
        billingType: "PIX",
      });
    }

    setClientDraft(saleClientToDraft(currentSale));

    initializedForOpenRef.current = true;
  }, [open, sale, saleQuery.data, saleQuery.isLoading]);
  const gatewayFees = gatewayFeesQuery.data ?? [];

  function getFeeRate(gateway: string, paymentType: string): number {
    const gatewayConfig = gatewayFees.find((item) => item.gateway === gateway);
    const option = gatewayConfig?.paymentOptions.find((item) => item.paymentType === paymentType);
    const feeRate = option?.feeRate;
    return feeRate !== undefined ? Number(feeRate) : 0;
  }

  function updatePaymentDraft(field: keyof SalePaymentDraft, value: string) {
    setPaymentDraft((prev) => {
      if (field === "paymentType") {
        const wasPerUnit = ["INSTALLMENT", "SUBSCRIPTION"].includes(prev.paymentType);
        const isPerUnit = ["INSTALLMENT", "SUBSCRIPTION"].includes(value);
        const wasFullLike = ["FULL_PAYMENT", "ENTRY"].includes(prev.paymentType);
        const isFullLike = ["FULL_PAYMENT", "ENTRY"].includes(value);

        let nextAmount = prev.amount;

        if (wasPerUnit && isFullLike) {
          const unit = parsePaymentAmount(prev.amount);
          const count = Number(prev.totalInstallments) || 1;
          if (unit > 0) {
            nextAmount = String(unit * count);
          }
        } else if (wasFullLike && isPerUnit) {
          const total = parsePaymentAmount(prev.amount);
          const count = Number(prev.totalInstallments) || 1;
          if (total > 0 && count > 0) {
            nextAmount = String(Number((total / count).toFixed(2)));
          }
        }

        return {
          ...prev,
          paymentType: value,
          amount: nextAmount,
          totalInstallments: isPerUnit ? (prev.totalInstallments || "1") : "1",
          ciclo: value === "SUBSCRIPTION" ? prev.ciclo || DEFAULT_SUBSCRIPTION_CYCLE : DEFAULT_SUBSCRIPTION_CYCLE,
        };
      }

      if (field === "totalInstallments") {
        return { ...prev, totalInstallments: value };
      }

      if (field === "amount") {
        return { ...prev, amount: value };
      }

      return { ...prev, [field]: value };
    });
  }

  function updateClientDraft(field: keyof AssinaturaClientDraft, value: string) {
    setClientDraft((prev) => ({ ...prev, [field]: value }));
  }

  const createLinkMutation = useMutation({
    mutationFn: async () => {
      if (!targetPayment?.id) {
        throw new Error(t("sales.paymentLink.noPayment"));
      }

      if (!isValidAsaasPaymentDraft(paymentDraft)) {
        throw new Error(t("sales.paymentLink.incomplete"));
      }

      if (targetPayment.linkPagamento) {
        throw new Error(t("sales.paymentLink.alreadyLinked"));
      }

      return createAsaasPaymentLinkForSale(sale.id, targetPayment.id, {
        type: paymentDraft.paymentType,
        amount: parsePaymentAmount(paymentDraft.amount),
        billingType: paymentDraft.billingType,
        dueDate: paymentDraft.dueDate,
        client: {
          nome: clientDraft.nome.trim(),
          cpf: clientDraft.cpf.trim(),
          telefone: clientDraft.telefone.trim(),
          ...(clientDraft.email.trim() ? { email: clientDraft.email.trim() } : {}),
        },
        ...(paymentDraft.paymentType === "SUBSCRIPTION"
          ? { ciclo: paymentDraft.ciclo || DEFAULT_SUBSCRIPTION_CYCLE }
          : {}),
        ...(["INSTALLMENT", "SUBSCRIPTION"].includes(paymentDraft.paymentType)
          ? { totalInstallments: Number(paymentDraft.totalInstallments || "1") }
          : {}),
      });
    },
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["sales"] });
      await queryClient.invalidateQueries({ queryKey: ["sale", sale.id] });

      setGeneratedLink(result.linkPagamento);
      toast.success(t("sales.paymentLink.linked"));
    },
    onError: (error: unknown) => {
      const message = error instanceof Error ? error.message.trim() : "";
      toast.error(!message || /asaas|\bAPI\b|gateway/i.test(message) ? t("sales.paymentLink.createFailed") : message);
    },
  });

  const feeRate = getFeeRate("ASAAS", paymentDraft.paymentType);
  const canSubmit = Boolean(
    targetPayment?.id
    && isValidAsaasPaymentDraft(paymentDraft)
    && isValidAssinaturaClientDraft(clientDraft)
    && !targetPayment.linkPagamento,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2 className="h-5 w-5" />
            {t("sales.paymentLink.title")}
          </DialogTitle>
          <DialogDescription>
            {t("sales.paymentLink.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <AssinaturaClientFields
            client={clientDraft}
            onUpdateClient={updateClientDraft}
          />

          <AsaasPaymentConfigForm
            payment={paymentDraft}
            currency={saleData.currency || "BRL"}
            gatewayFees={gatewayFees}
            gatewayFeesLoading={gatewayFeesQuery.isLoading}
            feeRate={feeRate}
            onUpdatePayment={updatePaymentDraft}
          />

          {generatedLink && (
            <div className="space-y-2 rounded-md border border-primary/30 bg-primary/5 p-3">
              <p className="text-xs font-medium text-muted-foreground">{t("sales.paymentLink.generated")}</p>
              <p className="break-all text-sm">{generatedLink}</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="h-7 gap-1 text-xs" asChild>
                  <a href={generatedLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3 w-3" />
                    {t("sales.paymentLink.open")}
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-xs"
                  onClick={() => {
                    void navigator.clipboard.writeText(generatedLink);
                    toast.success(t("sales.paymentLink.copied"));
                  }}
                >
                  <Copy className="h-3 w-3" />
                  {t("sales.paymentLink.copy")}
                </Button>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {generatedLink ? t("sales.paymentLink.close") : t("common.cancel")}
          </Button>
          {!generatedLink && (
            <Button
              onClick={() => createLinkMutation.mutate()}
              disabled={createLinkMutation.isPending || !canSubmit}
            >
              {createLinkMutation.isPending ? t("sales.paymentLink.working") : t("sales.paymentLink.submit")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreatePaymentLinkDialog;
