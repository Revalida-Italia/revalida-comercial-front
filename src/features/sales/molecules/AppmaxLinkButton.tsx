import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createAppmaxPaymentLink, type SaleRecord } from "@/services/commercialApi";

export function AppmaxLinkButton({ saleId, paymentId }: { saleId: string; paymentId: string }) {
  const cache = useQueryClient();
  const issue = useMutation({
    mutationFn: () => createAppmaxPaymentLink(saleId, paymentId),
    onSuccess: async (linkPagamento) => {
      cache.setQueryData<SaleRecord>(["sale", saleId], (sale) => sale && ({
        ...sale,
        payments: sale.payments.map((p) => p.id === paymentId ? { ...p, linkPagamento } : p),
      }));
      toast.success("Link Appmax pronto para copiar.");
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["sale", saleId] }),
        cache.invalidateQueries({ queryKey: ["sales"] }),
      ]);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Não foi possível gerar o link Appmax."),
  });
  return (
    <Button type="button" size="sm" variant="outline" disabled={issue.isPending} onClick={() => issue.mutate()}>
      {issue.isPending ? "Gerando link…" : "Gerar link Appmax"}
    </Button>
  );
}
