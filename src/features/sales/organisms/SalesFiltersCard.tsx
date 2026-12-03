import { useQuery } from "@tanstack/react-query";
import { Files, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { t } from "@/i18n";
import { listGatewayFees } from "@/services/commercialApi";
import { saleStatusLabel } from "../utils";
import { SalesFiltersCardProps } from "../types";
import { cn } from "@/lib/utils";

const SalesFiltersCard = ({
  searchTerm,
  gateway,
  status = "all",
  exchangeScope = "all",
  onSearchTermChange,
  onGatewayChange,
  onStatusChange,
  onExchangeScopeChange,
  onClearFilters,
  duplicateOnly = false,
  onDuplicateOnlyChange,
  duplicatesUnavailable = false,
  compact = false,
  showStatusFilter = false,
}: SalesFiltersCardProps) => {
  const { data: gatewayFees = [] } = useQuery({
    queryKey: ["gatewayFees", "active"],
    queryFn: () => listGatewayFees({ includeInactive: false }),
  });

  const hasActiveFilters =
    Boolean(searchTerm)
    || gateway !== "all"
    || (showStatusFilter && status !== "all")
    || exchangeScope !== "all"
    || duplicateOnly;

  const duplicateFilter = onDuplicateOnlyChange ? (
    <Button
      type="button"
      variant={duplicateOnly ? "secondary" : "outline"}
      aria-pressed={duplicateOnly}
      disabled={duplicatesUnavailable}
      onClick={() => onDuplicateOnlyChange(!duplicateOnly)}
      className={cn("h-10 shrink-0", compact && "border-border/80 shadow-sm")}
    >
      <Files className="mr-1.5 h-4 w-4" aria-hidden="true" />
      {t("sales.filters.duplicateSubscription")}
    </Button>
  ) : null;

  const duplicatesNotice = onDuplicateOnlyChange && duplicatesUnavailable ? (
    <p className="text-sm text-muted-foreground" role="status">
      {t("sales.filters.duplicatesUnavailable")}
    </p>
  ) : null;

  const exchangeSelect = onExchangeScopeChange ? (
    <Select value={exchangeScope} onValueChange={onExchangeScopeChange}>
      <SelectTrigger
        id="exchangeScope"
        className={cn(
          compact
            && "h-10 w-full shrink-0 border-border/80 shadow-sm outline-none focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 sm:w-[180px]",
        )}
      >
        <SelectValue placeholder="Câmbio" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todas as moedas</SelectItem>
        <SelectItem value="with_fx">Com cotação (FX)</SelectItem>
        <SelectItem value="without_fx">Só BRL sem cotação</SelectItem>
      </SelectContent>
    </Select>
  ) : null;

  const statusSelect = showStatusFilter && onStatusChange ? (
    <Select value={status} onValueChange={onStatusChange}>
      <SelectTrigger
        id="status"
        className={cn(
          compact
            && "h-10 w-full shrink-0 border-border/80 shadow-sm outline-none focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 sm:w-[170px]",
        )}
      >
        <SelectValue placeholder="Status" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">Todos os status</SelectItem>
        <SelectItem value="PENDING">{saleStatusLabel("PENDING")}</SelectItem>
        <SelectItem value="CONCLUDED">{saleStatusLabel("CONCLUDED")}</SelectItem>
        <SelectItem value="ARCHIVED">{saleStatusLabel("ARCHIVED")}</SelectItem>
      </SelectContent>
    </Select>
  ) : null;

  if (compact) {
    return (
      <div className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative min-w-0 flex-[1_1_40%] rounded-md bg-muted-foreground/10 p-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="search"
            placeholder="Buscar por nome, email ou documento..."
            value={searchTerm}
            onChange={(e) => onSearchTermChange(e.target.value)}
            className="h-10 border-border/80 bg-background pl-10 shadow-sm outline-none focus:border-primary/40 focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </div>

        <div className="rounded-md bg-muted-foreground/10 p-2">
          <Select value={gateway} onValueChange={onGatewayChange}>
            <SelectTrigger
              id="gateway"
              className="h-10 w-full shrink-0 border-border/80 shadow-sm outline-none focus:ring-0 focus:ring-offset-0 focus-visible:ring-0 sm:w-[16.5rem]"
            >
              <SelectValue placeholder={t("sales.filters.allMethods")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("sales.filters.allMethods")}</SelectItem>
              {gatewayFees.map((item) => (
                <SelectItem key={item.gateway} value={item.gateway}>
                  {item.gateway}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {exchangeSelect ? <div className="rounded-md bg-muted-foreground/10 p-2">{exchangeSelect}</div> : null}
        {statusSelect ? <div className="rounded-md bg-muted-foreground/10 p-2">{statusSelect}</div> : null}
        {duplicateFilter ? <div className="rounded-md bg-muted-foreground/10 p-2">{duplicateFilter}</div> : null}

        {hasActiveFilters && (
          <div className="rounded-md bg-muted-foreground/10 p-2">
            <Button variant="ghost" size="sm" onClick={onClearFilters} className="h-10 shrink-0 px-2">
              <X className="mr-1 h-4 w-4" />
              Limpar
            </Button>
          </div>
        )}
      </div>
      {duplicatesNotice}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg">Filtros</CardTitle>
            <CardDescription>Busque vendas por texto livre, gateway ou status</CardDescription>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onClearFilters}>
              <X className="h-4 w-4 mr-1" />
              Limpar
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className={cn("grid gap-4", showStatusFilter ? "md:grid-cols-3" : "md:grid-cols-2")}>
          <div className="space-y-2">
            <Label htmlFor="search">Busca livre</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="search"
                placeholder="Pesquisa por nome, email ou documento..."
                value={searchTerm}
                onChange={(e) => onSearchTermChange(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gateway">Gateway de pagamento</Label>
            <Select value={gateway} onValueChange={onGatewayChange}>
              <SelectTrigger id="gateway">
                <SelectValue placeholder={t("sales.filters.allMethods")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("sales.filters.allMethods")}</SelectItem>
                {gatewayFees.map((item) => (
                  <SelectItem key={item.gateway} value={item.gateway}>
                    {item.gateway}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showStatusFilter && onStatusChange ? (
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              {statusSelect}
            </div>
          ) : null}

          {duplicateFilter ? <div className="flex items-end">{duplicateFilter}</div> : null}
        </div>
        {duplicatesNotice}
      </CardContent>
    </Card>
  );
};

export default SalesFiltersCard;
