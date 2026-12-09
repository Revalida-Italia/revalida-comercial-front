import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Notranslate } from "@/components/Notranslate";
import DisplayCurrencySelect from "@/components/DisplayCurrencySelect";
import { formatCareerPlanStartDateLabel } from "@/features/admin-career-plan/careerPlanStartDate";
import UserSearchCard from "@/features/admin-career-plan/organisms/UserSearchCard";
import DetailedReportSection from "@/features/dashboard/DetailedReportSection";
import PeriodSelector from "@/features/dashboard/PeriodSelector";
import { useDashboardPeriod } from "@/features/dashboard/useDashboardPeriod";
import SaleListCard, { SalesListHeader } from "@/features/sales/organisms/SaleListCard";
import SalesFiltersCard from "@/features/sales/organisms/SalesFiltersCard";
import SalesSummaryCards from "@/features/sales/organisms/SalesSummaryCards";
import SalesDashboardFeature from "@/features/sales-dashboard/SalesDashboardFeature";
import { t } from "@/i18n";
import { canViewGlobalSalesExtras, getProfile, hasRole } from "@/lib/session";
import { canMutateSales, listUsers, searchUsers, type UserSearchResult } from "@/services/usersApi";
import { listAsaasDuplicates, listSales, type ExchangeScope } from "@/services/commercialApi";
import { saleDisplayLabel } from "@/features/dashboard/reportModel";
import { fetchDetailedReport } from "@/services/reportsApi";
import type { DisplayCurrency } from "@/services/exchangeRatesApi";
import { duplicateSaleIds } from "@/features/sales/asaasDuplicates";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useDebounce } from "use-debounce";

const Dashboard = () => {
  const canSeeGlobalSalesExtras = canViewGlobalSalesExtras();
  const isAdmin = hasRole("ADMIN");
  const { range, preset, debouncedFrom, debouncedTo, selectPreset, setRange } = useDashboardPeriod();
  const [searchTerm, setSearchTerm] = useState("");
  const [gateway, setGateway] = useState("all");
  const [status, setStatus] = useState("all");
  const [exchangeScope, setExchangeScope] = useState<ExchangeScope>("all");
  const [duplicateOnly, setDuplicateOnly] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>("BRL");
  const [sellerId, setSellerId] = useState("all");
  const [sellerSearchTerm, setSellerSearchTerm] = useState("");
  const [selectedSeller, setSelectedSeller] = useState<UserSearchResult | null>(null);
  const [debouncedSearchTerm] = useDebounce(searchTerm, 300);
  const [debouncedSellerSearchTerm] = useDebounce(sellerSearchTerm, 300);
  const selectedSellerId = isAdmin && sellerId !== "all" ? sellerId : undefined;

  const salesQuery = useQuery({
    queryKey: ["sales", debouncedSearchTerm, gateway, status, exchangeScope, displayCurrency, debouncedFrom, debouncedTo, selectedSellerId ?? ""],
    queryFn: ({ signal }) => listSales({
      searchTerm: debouncedSearchTerm || undefined,
      gateway: gateway !== "all" ? gateway : undefined,
      status: status !== "all" ? status : undefined,
      exchangeScope: exchangeScope !== "all" ? exchangeScope : undefined,
      displayCurrency,
      from: debouncedFrom,
      to: debouncedTo,
      sellerId: selectedSellerId,
      signal,
    }),
  });

  const usersQuery = useQuery({
    queryKey: ["dashboard-users", debouncedSellerSearchTerm],
    queryFn: () => (
      debouncedSellerSearchTerm.trim()
        ? searchUsers(debouncedSellerSearchTerm)
        : listUsers()
    ),
    enabled: isAdmin,
    staleTime: 60_000,
  });

  const reportQuery = useQuery({
    queryKey: ["detailed-report", debouncedFrom, debouncedTo, selectedSellerId ?? ""],
    queryFn: ({ signal }) => fetchDetailedReport({
      from: debouncedFrom,
      to: debouncedTo,
      sellerId: selectedSellerId,
      signal,
    }),
  });

  const canReviewAsaasDuplicates = canSeeGlobalSalesExtras;
  const duplicatesQuery = useQuery({
    queryKey: ["sales", "asaas-duplicates"],
    queryFn: listAsaasDuplicates,
    enabled: canReviewAsaasDuplicates,
    retry: false,
  });

  const handleClearFilters = () => {
    setSearchTerm("");
    setGateway("all");
    setStatus("all");
    setExchangeScope("all");
    setDuplicateOnly(false);
  };

  const sellerOptions = useMemo(
    () => (usersQuery.data ?? []).filter((user) => user.role === "SELLER" || !user.role),
    [usersQuery.data],
  );
  const sales = useMemo(() => {
    const rows = salesQuery.data?.sales ?? [];
    if (!selectedSellerId) return rows;
    return rows.filter((sale) => (
      sale.sellerId === selectedSellerId
      || sale.seller?.id === selectedSellerId
      || sale.seller?.externalId === selectedSellerId
    ));
  }, [salesQuery.data?.sales, selectedSellerId]);
  const duplicatesUnavailable = canReviewAsaasDuplicates && duplicatesQuery.isError;
  const duplicateIds = useMemo(
    () => duplicateSaleIds(duplicatesQuery.data ?? []),
    [duplicatesQuery.data],
  );
  const visibleSales = duplicateOnly && !duplicatesUnavailable
    ? sales.filter((sale) => duplicateIds.has(sale.id))
    : sales;
  const filtersActive = Boolean(
    searchTerm.trim()
    || debouncedSearchTerm.trim()
    || gateway !== "all"
    || status !== "all"
    || exchangeScope !== "all"
    || duplicateOnly,
  );
  const summary = salesQuery.data?.summary ?? {
    totalSales: 0,
    totalAmount: 0,
    grossPaymentsThisMonth: 0,
    totalGatewayFeesThisMonth: 0,
    netReceivedThisMonth: 0,
    comission: 0,
    comissionFuture: 0,
    totalFixedCostsThisMonth: 0,
    netMarginThisMonth: 0,
    netMarginPercent: 0,
  };
  const ratesStale = Boolean(summary.ratesStale);
  const rateDate = summary.rateDate;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border/60 bg-gradient-to-br from-background to-muted/30 px-4 py-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">{t("sales.dashboard.title")}</h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("sales.dashboard.subtitle")}
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <PeriodSelector preset={preset} range={range} onPreset={selectPreset} onRange={setRange} />
          <DisplayCurrencySelect
            value={displayCurrency}
            onChange={setDisplayCurrency}
            ratesStale={ratesStale}
            rateDate={rateDate}
            label={t("sales.dashboard.currency")}
          />
        </div>
      </div>

      <SalesSummaryCards
        summary={summary}
        sales={sales}
        canViewFixedCosts={canSeeGlobalSalesExtras}
        displayCurrency={displayCurrency}
        period={preset}
      />

      <div className="space-y-2">
        <SalesFiltersCard
          searchTerm={searchTerm}
          gateway={gateway}
          status={status}
          exchangeScope={exchangeScope}
          onSearchTermChange={setSearchTerm}
          onGatewayChange={setGateway}
          onStatusChange={setStatus}
          onExchangeScopeChange={(value) => setExchangeScope(value as ExchangeScope)}
          onClearFilters={handleClearFilters}
          duplicateOnly={duplicateOnly}
          onDuplicateOnlyChange={canReviewAsaasDuplicates ? setDuplicateOnly : undefined}
          duplicatesUnavailable={duplicatesUnavailable}
          compact
          showStatusFilter={canSeeGlobalSalesExtras}
        />

        {isAdmin && (
          <div className="space-y-2">
            <UserSearchCard
              searchTerm={sellerSearchTerm}
              onSearchTermChange={(value) => {
                setSellerSearchTerm(value);
                if (sellerId !== "all") {
                  setSellerId("all");
                  setSelectedSeller(null);
                }
              }}
              searchResults={sellerOptions}
              isSearching={usersQuery.isLoading || usersQuery.isFetching}
              selectedUser={selectedSeller}
              onSelectUser={(user) => {
                setSellerId(user.externalId.trim() || "all");
                setSelectedSeller(user);
                setSellerSearchTerm(user.email || user.name || "");
              }}
              hideResultsWhenSelected
              selectedItemClassName="bg-[#0c3559] text-white hover:bg-[#0a2c4a]"
            />
            {selectedSeller && (
              <Card className="border-[#cfe0ec]">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{selectedSeller.name || selectedSeller.email}</p>
                    <p className="truncate text-xs text-muted-foreground">{selectedSeller.email}</p>
                    {selectedSeller.careerPlan ? (
                      <p className="text-xs text-muted-foreground">
                        <Notranslate>{selectedSeller.careerPlan.name}</Notranslate>
                        {" · "}
                        {formatCareerPlanStartDateLabel(selectedSeller.inTheCareerPlanSince)}
                      </p>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSellerSearchTerm("");
                      setSellerId("all");
                      setSelectedSeller(null);
                    }}
                  >
                    Limpar seleção
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        <SalesDashboardFeature
          mode={isAdmin ? "admin" : "seller"}
          sellerId={isAdmin ? sellerId : undefined}
          displayCurrency={displayCurrency}
          searchTerm={debouncedSearchTerm}
          gateway={gateway !== "all" ? gateway : undefined}
          status={status !== "all" ? status : undefined}
          exchangeScope={exchangeScope !== "all" ? exchangeScope : undefined}
          from={debouncedFrom}
          to={debouncedTo}
        />
      </div>

      {reportQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : reportQuery.isError ? (
        <div className="rounded-md bg-card p-6 shadow-[0_1px_2px_rgba(36,56,79,0.06)]">
          <p className="text-sm">Não foi possível carregar o relatório.</p>
          <Button type="button" variant="outline" className="mt-3" onClick={() => void reportQuery.refetch()}>
            {t("common.retry")}
          </Button>
        </div>
      ) : reportQuery.data ? (
        <DetailedReportSection
          report={{
            ...reportQuery.data,
            payments: reportQuery.data.payments.map((payment) => {
              const match = sales.find((sale) => sale.id === payment.saleId);
              return {
                ...payment,
                saleLabel: match?.soldAt
                  ? saleDisplayLabel({ clientName: payment.clientName, soldAt: match.soldAt })
                  : payment.saleLabel,
              };
            }),
          }}
          showSellers={isAdmin && !selectedSellerId}
          from={debouncedFrom}
          to={debouncedTo}
        />
      ) : null}

      <section className="space-y-3" aria-labelledby="sales-list-title">
        <h2 id="sales-list-title" className="text-xl font-semibold">{t("sales.list.title")}</h2>
        {salesQuery.isLoading ? (
          <div className="sale-list" aria-busy="true" aria-label={t("common.loading")}>
            {[1, 2, 3].map((item) => (
              <div key={item} className="sale-card rounded-md bg-card p-4 shadow-[0_1px_2px_rgba(36,56,79,0.06)]">
                <div className="sale-card-head space-y-2">
                  <div className="h-4 w-2/3 rounded bg-muted" />
                  <div className="h-3 w-1/2 rounded bg-muted" />
                </div>
                <div className="sale-card-nums">
                  {[1, 2, 3, 4].map((cell) => (
                    <div key={cell} className="space-y-2">
                      <div className="h-3 w-16 rounded bg-muted" />
                      <div className="h-4 w-20 rounded bg-muted" />
                    </div>
                  ))}
                </div>
                <div className="sale-card-acts">
                  <div className="h-9 w-36 rounded bg-muted" />
                  <div className="h-9 w-9 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : salesQuery.isError ? (
          <div className="rounded-md bg-card p-6 shadow-[0_1px_2px_rgba(36,56,79,0.06)]">
            <p className="text-sm">{t("sales.list.error")}</p>
            <Button type="button" variant="outline" className="mt-3" onClick={() => void salesQuery.refetch()}>
              {t("sales.list.retry")}
            </Button>
          </div>
        ) : visibleSales.length === 0 && filtersActive ? (
          <div className="rounded-md bg-card p-6 shadow-[0_1px_2px_rgba(36,56,79,0.06)]">
            <p className="text-sm">{t("sales.list.emptyFiltered")}</p>
            <Button type="button" variant="outline" className="mt-3" onClick={handleClearFilters}>
              {t("sales.list.clearFilters")}
            </Button>
          </div>
        ) : visibleSales.length === 0 ? (
          <div className="rounded-md bg-card p-6 shadow-[0_1px_2px_rgba(36,56,79,0.06)]">
            <p className="text-sm">{t("sales.list.empty")}</p>
            {canMutateSales(getProfile()?.role) ? (
              <Button asChild className="mt-3">
                <Link to="/nova-venda">{t("sales.list.emptyAction")}</Link>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="sale-list">
            <SalesListHeader />
            {visibleSales.map((sale) => (
              <SaleListCard key={sale.id} sale={sale} duplicateSubscription={duplicateIds.has(sale.id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default Dashboard;
