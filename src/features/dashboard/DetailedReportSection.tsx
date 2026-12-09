import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatDate } from "@/shared/utils/format";
import {
  paymentsToCsv,
  sortPayments,
  type DetailedReport,
  type PaymentSortKey,
  type ReportBreakdown,
  type ReportTotals,
} from "./reportModel";

const TOTAL_LABELS: Array<{ key: keyof ReportTotals; label: string }> = [
  { key: "sold", label: "Vendido" },
  { key: "received", label: "Recebido" },
  { key: "pending", label: "Pendente" },
  { key: "overdue", label: "Em atraso" },
  { key: "commissionPaid", label: "Comissão paga" },
  { key: "commissionPending", label: "Comissão pendente" },
];

const PAYMENT_COLUMNS: Array<{ key: PaymentSortKey; label: string }> = [
  { key: "clientName", label: "Cliente" },
  { key: "saleLabel", label: "Venda" },
  { key: "installment", label: "Parcela" },
  { key: "amount", label: "Valor" },
  { key: "dueDate", label: "Vencimento" },
  { key: "paidAt", label: "Pagamento" },
  { key: "gateway", label: "Gateway" },
  { key: "status", label: "Status" },
  { key: "commission", label: "Comissão" },
];

type DetailedReportSectionProps = {
  report: DetailedReport;
  showSellers: boolean;
  from: string;
  to: string;
};

function BreakdownTable({ title, rows, currency }: { title: string; rows: ReportBreakdown[]; currency: string }) {
  if (rows.length === 0) return null;
  return (
    <Card className="border-border/70">
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm text-[#0c3559]">{title}</CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{title}</TableHead>
              {TOTAL_LABELS.map((column) => (
                <TableHead key={column.key} className="text-right">{column.label}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell>{row.label}</TableCell>
                {TOTAL_LABELS.map((column) => (
                  <TableCell key={column.key} className="text-right tabular-nums">
                    {formatCurrency(row[column.key], currency)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

const DetailedReportSection = ({ report, showSellers, from, to }: DetailedReportSectionProps) => {
  const [sortKey, setSortKey] = useState<PaymentSortKey>("dueDate");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const currency = report.currency || "BRL";
  const payments = useMemo(
    () => sortPayments(report.payments, sortKey, direction),
    [report.payments, sortKey, direction],
  );

  function toggleSort(key: PaymentSortKey) {
    if (sortKey === key) {
      setDirection((current) => (current === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setDirection("asc");
  }

  function exportCsv() {
    const blob = new Blob([paymentsToCsv(payments)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `relatorio-${from}-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="space-y-3" aria-labelledby="detailed-report-title">
      <h2 id="detailed-report-title" className="text-xl font-semibold">Relatório do período</h2>
      <div className="grid grid-cols-2 gap-2 xl:grid-cols-6">
        {TOTAL_LABELS.map((column) => (
          <Card key={column.key} className="border-border/70">
            <CardContent className="p-2.5">
              <p className="text-[11px] text-muted-foreground">{column.label}</p>
              <p className="mt-1 text-sm font-semibold tabular-nums">{formatCurrency(report.totals[column.key], currency)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {showSellers ? <BreakdownTable title="Vendedor" rows={report.bySeller} currency={currency} /> : null}
      <BreakdownTable title="Gateway" rows={report.byGateway} currency={currency} />
      <BreakdownTable title="Mês" rows={report.byMonth} currency={currency} />

      <Card className="border-border/70">
        <CardHeader className="flex flex-row items-center justify-between gap-2 p-3 pb-2">
          <CardTitle className="text-sm text-[#0c3559]">Pagamentos</CardTitle>
          <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs" onClick={exportCsv}>
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </Button>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          {payments.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhum pagamento no período.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {PAYMENT_COLUMNS.map((column) => {
                    const active = sortKey === column.key;
                    const Icon = !active ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
                    return (
                      <TableHead key={column.key}>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-left"
                          onClick={() => toggleSort(column.key)}
                        >
                          {column.label}
                          <Icon className="h-3.5 w-3.5" />
                        </button>
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell>{payment.clientName}</TableCell>
                    <TableCell>{payment.saleLabel}</TableCell>
                    <TableCell>{payment.installment}</TableCell>
                    <TableCell className="tabular-nums">{formatCurrency(payment.amount, currency)}</TableCell>
                    <TableCell>{payment.dueDate ? formatDate(payment.dueDate) : "—"}</TableCell>
                    <TableCell>{payment.paidAt ? formatDate(payment.paidAt) : "—"}</TableCell>
                    <TableCell>{payment.gateway}</TableCell>
                    <TableCell>{payment.status}</TableCell>
                    <TableCell>{payment.commission}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </section>
  );
};

export default DetailedReportSection;
