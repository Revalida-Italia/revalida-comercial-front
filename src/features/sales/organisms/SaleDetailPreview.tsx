import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { CommissionBreakdownResult } from "@/services/commissionApi";
import { buildCommissionBreakdown } from "@/services/commissionApi";
import type { SalePayment, SaleRecord } from "@/services/commercialApi";
import { toNumberOrZero } from "@/shared/utils/number";
import { getPaymentGrossValue, isMonthlySubscriptionPayment } from "@/shared/utils/payment";
import type { ConfiguredSalePayment, FilledSaleCustomer } from "@/features/new-sale/types";
import { readStripePaymentMethod } from "@/features/sales/utils/stripePaymentMethod";
import { isCancelledStatus, type CommissionPayView } from "@/features/sales/utils/commissionStatus";
import { getSaleCommissionValue, saleAllowsStripeCheckoutLink } from "../utils";
import SaleSummary from "@/features/new-sale/organisms/SaleSummary";
import { buildCourseSummary } from "@/features/new-sale/courses/copy";
import { listCourseCatalog } from "@/features/new-sale/courses/catalogApi";
import { draftFromItems, readCourseItems, servicesFromRecord } from "@/features/new-sale/courses/model";
import type { TeachingCatalog } from "@/features/new-sale/courses/types";

const EMPTY_CATALOG: TeachingCatalog = { modules: [], courses: [] };

type SaleDetailPreviewProps = {
  sale: SaleRecord;
  readOnly?: boolean;
  canManagePaymentStatus?: boolean;
  updatingPaymentId?: string | null;
  onMarkPaymentPaid?: (paymentId: string, paidAt: string) => void;
  onMarkPaymentPending?: (paymentId: string) => void;
  onOpenStripeCheckout?: (paymentId: string) => void;
  canPayCommission?: boolean;
  payingCommissionPaymentId?: string | null;
  onPayCommission?: (paymentId: string, paidAt: string) => void;
  onUnmarkCommission?: (paymentId: string) => void;
};

function toCommissionView(payment: SalePayment): CommissionPayView | undefined {
  if (!payment.commission) {
    return undefined;
  }

  const cancelled = isCancelledStatus(payment.status) || isCancelledStatus(payment.commission.status);
  return {
    status: cancelled ? "CANCELLED" : payment.commission.status,
    paidAt: payment.commission.paidAt ?? null,
    eligibleAt: cancelled ? null : payment.commission.eligibleAt ?? null,
    canPay: cancelled ? false : Boolean(payment.commission.canPay),
  };
}

const SaleDetailPreview = ({
  sale,
  readOnly = false,
  canManagePaymentStatus = false,
  updatingPaymentId = null,
  onMarkPaymentPaid,
  onMarkPaymentPending,
  onOpenStripeCheckout,
  canPayCommission = false,
  payingCommissionPaymentId = null,
  onPayCommission,
  onUnmarkCommission,
}: SaleDetailPreviewProps) => {
  const catalogQuery = useQuery({
    queryKey: ["sales", "course-catalog"],
    queryFn: listCourseCatalog,
    staleTime: 5 * 60_000,
  });
  const catalog = catalogQuery.data ?? EMPTY_CATALOG;
  const clients = sale.clients ?? [];
  const items = sale.items ?? [];
  const payments = sale.payments ?? [];
  const filledCustomers: FilledSaleCustomer[] = clients.map((client) => ({
    name: client.nameCiphertext || "Sem nome",
    document: client.documentCiphertext || undefined,
    telefone: client.telefone || "-",
    email: client.email || undefined,
  }));

  const courseItems = readCourseItems(items);
  const courseSummary = courseItems.length > 0
    ? buildCourseSummary(
      { ...draftFromItems(courseItems, courseItems[0]?.startsAt || ""), services: servicesFromRecord(sale) },
      catalog,
      clients.map((client) => client.nameCiphertext || ""),
    )
    : undefined;
  const saleItems = courseSummary
    ? []
    : items.map((item) => ({
      productName: item.product?.name || "Produto não identificado",
      releaseDate: item.releaseDate?.slice(0, 10) ?? "",
    }));

  const configuredPayments: ConfiguredSalePayment[] = payments.map((payment) => ({
    id: payment.id,
    status: payment.status,
    paymentDate: payment.paymentDate?.slice(0, 10) ?? undefined,
    gateway: payment.gateway,
    paymentType: payment.type,
    amount: toNumberOrZero(payment.amount),
    totalInstallments: payment.totalInstallments ?? undefined,
    installmentNumber: payment.installmentNumber ?? undefined,
    dueDate: payment.dueDate?.slice(0, 10) ?? undefined,
    feeRate: toNumberOrZero(payment.gatewayFeeRateSnapshot ?? payment.gatewayFee?.feeRate),
    linkPagamento: payment.linkPagamento ?? undefined,
    billingType: payment.billingType
      ? (String(payment.billingType).toUpperCase() as ConfiguredSalePayment["billingType"])
      : null,
    commission: toCommissionView(payment),
    ...(payment.gateway === "STRIPE"
      ? { stripePaymentMethod: readStripePaymentMethod(payment.stripePaymentMethod) }
      : {}),
    ciclo: payment.ciclo ? (payment.ciclo as ConfiguredSalePayment["ciclo"]) : undefined,
  }));

  const commissionRate = toNumberOrZero(sale.seller?.careerPlan?.individualCommissionRate);
  const totalCommission = getSaleCommissionValue(sale);

  const commissionBreakdown: CommissionBreakdownResult = useMemo(() => {
    const breakdown = buildCommissionBreakdown(
      configuredPayments.map((payment) => {
        if (isMonthlySubscriptionPayment(payment, configuredPayments)) {
          return {
            gateway: payment.gateway,
            paymentType: "ONE_TIME",
            amount: payment.amount,
            feeRate: payment.feeRate,
          };
        }

        return {
          gateway: payment.gateway,
          paymentType: payment.paymentType,
          amount: payment.amount,
          feeRate: payment.feeRate,
          totalInstallments: payment.totalInstallments,
        };
      }),
      commissionRate,
    );

    return {
      ...breakdown,
      totalCommission,
      payments: breakdown.payments.map((payment, index) => ({
        ...payment,
        commissionAmount: toNumberOrZero(payments[index]?.commission?.amount),
      })),
    };
  }, [configuredPayments, commissionRate, payments, totalCommission]);

  const getFeeRate = (gateway: string, paymentType: string) => {
    const payment = configuredPayments.find((item) => item.gateway === gateway && item.paymentType === paymentType);
    return payment?.feeRate ?? 0;
  };

  const paymentGrossValue = (payment: ConfiguredSalePayment) => getPaymentGrossValue(payment, configuredPayments);

  return (
    <SaleSummary
      filledCustomers={filledCustomers}
      saleItems={saleItems}
      courseSummary={courseSummary}
      courseLayout={courseSummary ? "compact" : undefined}
      configuredPayments={configuredPayments}
      commissionBreakdown={commissionBreakdown}
      estimatedCommission={totalCommission}
      currency={sale.currency || "BRL"}
      careerPlanName={sale.seller?.careerPlan?.name}
      showCommissionRateWarning
      getFeeRate={getFeeRate}
      paymentGrossValue={paymentGrossValue}
      saleId={readOnly ? undefined : sale.id}
      canManagePaymentStatus={canManagePaymentStatus}
      updatingPaymentId={updatingPaymentId}
      onMarkPaymentPaid={onMarkPaymentPaid}
      onMarkPaymentPending={onMarkPaymentPending}
      onOpenStripeCheckout={saleAllowsStripeCheckoutLink(sale) ? onOpenStripeCheckout : undefined}
      canPayCommission={canPayCommission}
      payingCommissionPaymentId={payingCommissionPaymentId}
      onPayCommission={onPayCommission}
      onUnmarkCommission={onUnmarkCommission}
    />
  );
};

export default SaleDetailPreview;
