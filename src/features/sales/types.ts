export interface SalesFiltersCardProps {
  searchTerm: string;
  gateway: string;
  status?: string;
  exchangeScope?: string;
  onSearchTermChange: (value: string) => void;
  onGatewayChange: (value: string) => void;
  onStatusChange?: (value: string) => void;
  onExchangeScopeChange?: (value: string) => void;
  onClearFilters: () => void;
  duplicateOnly?: boolean;
  onDuplicateOnlyChange?: (value: boolean) => void;
  duplicatesUnavailable?: boolean;
  compact?: boolean;
  showStatusFilter?: boolean;
}
