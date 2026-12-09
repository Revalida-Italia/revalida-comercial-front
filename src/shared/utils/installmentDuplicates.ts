export type InstallmentRow = {
  id?: string | null;
  paymentId?: string | null;
  saleId?: string | null;
  type?: string | null;
  gateway?: string | null;
  installmentNumber?: number | null;
  dueDate?: string | null;
  scheduledDate?: string | null;
  amount?: number | string | null;
  status?: string | null;
};

function statusRank(status?: string | null): number {
  const value = String(status ?? "").toUpperCase();
  if (value === "PAID" || value === "PAGA") return 3;
  if (value === "PENDING") return 2;
  if (value === "OVERDUE") return 1;
  return 0;
}

function installmentKey(row: InstallmentRow): string | null {
  const status = String(row.status ?? "").toUpperCase();
  if (status === "CANCELLED" || status === "CANCELED") return null;

  const number = Number(row.installmentNumber);
  if (Number.isFinite(number) && number > 0) {
    const due = String(row.dueDate ?? row.scheduledDate ?? "").slice(0, 10);
    const amount = Number(row.amount);
    const amountKey = Number.isFinite(amount) ? amount.toFixed(2) : "";
    return [
      row.saleId ?? "",
      String(row.type ?? "").toUpperCase(),
      String(row.gateway ?? "").toUpperCase(),
      String(number),
      due,
      amountKey,
    ].join("|");
  }

  const paymentId = String(row.paymentId ?? "").trim();
  if (paymentId) return `payment|${paymentId}`;
  return null;
}

function preferRow<T extends InstallmentRow>(current: T, candidate: T): T {
  const rankDiff = statusRank(candidate.status) - statusRank(current.status);
  if (rankDiff > 0) return candidate;
  return current;
}

/** Collapse repeated installments. A pending copy wins over an overdue duplicate, so the extra row is not counted again. */
export function dedupeInstallments<T extends InstallmentRow>(rows: T[]): { rows: T[]; removed: T[] } {
  const indexByKey = new Map<string, number>();
  const kept: T[] = [];
  const removed: T[] = [];

  rows.forEach((row) => {
    const key = installmentKey(row);
    if (!key) {
      kept.push(row);
      return;
    }

    const existingIndex = indexByKey.get(key);
    if (existingIndex == null) {
      indexByKey.set(key, kept.length);
      kept.push(row);
      return;
    }

    const current = kept[existingIndex];
    const preferred = preferRow(current, row);
    if (preferred === row) {
      removed.push(current);
      kept[existingIndex] = row;
      return;
    }

    removed.push(row);
  });

  return { rows: kept, removed };
}

export type InstallmentCountTotals = {
  pendingCount: number;
  pendingAmount: number;
  overdueCount: number;
  overdueAmount: number;
};

function money(value: number): number {
  return Math.max(0, Math.round(value * 100) / 100);
}

export function subtractRemovedInstallments(
  totals: InstallmentCountTotals,
  removed: InstallmentRow[],
): InstallmentCountTotals {
  let pendingCount = totals.pendingCount;
  let pendingAmount = totals.pendingAmount;
  let overdueCount = totals.overdueCount;
  let overdueAmount = totals.overdueAmount;

  removed.forEach((row) => {
    const status = String(row.status ?? "").toUpperCase();
    const amount = Number(row.amount);
    const value = Number.isFinite(amount) ? amount : 0;
    if (status === "OVERDUE") {
      overdueCount = Math.max(0, overdueCount - 1);
      overdueAmount = money(overdueAmount - value);
      return;
    }
    if (status === "PENDING") {
      pendingCount = Math.max(0, pendingCount - 1);
      pendingAmount = money(pendingAmount - value);
    }
  });

  return { ...totals, pendingCount, pendingAmount, overdueCount, overdueAmount };
}
