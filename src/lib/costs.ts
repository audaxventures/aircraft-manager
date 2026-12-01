import { prisma } from "@/lib/db";
import { toNumber } from "@/lib/format";
import { getTripHoursAndMiles } from "@/lib/trips";

export type Currency = "CAD" | "USD";
export const CURRENCIES: Currency[] = ["CAD", "USD"];

export type CurrencyAmounts = Record<Currency, number>;
export type CurrencyRates = Record<Currency, number | null>;

function zeroAmounts(): CurrencyAmounts {
  return { CAD: 0, USD: 0 };
}

export interface CostEntryDto {
  id: string;
  date: Date;
  categoryId: string;
  categoryName: string;
  categoryType: "FIXED" | "DIRECT";
  /** True when the entry's category has been archived in Settings. */
  categoryArchived: boolean;
  vendorId: string | null;
  vendorName: string | null;
  invoiceNumber: string | null;
  amount: number;
  currency: Currency;
  notes: string | null;
  attachmentCount: number;
}

export interface CostFilters {
  from?: Date;
  to?: Date;
  categoryId?: string;
  type?: "FIXED" | "DIRECT";
  vendorId?: string;
  currency?: Currency;
  /** Leave out entries whose category is archived (used by exports). */
  excludeArchivedCategories?: boolean;
}

function buildWhere(filters: CostFilters) {
  return {
    archived: false,
    ...(filters.from || filters.to
      ? {
          date: {
            ...(filters.from ? { gte: filters.from } : {}),
            ...(filters.to ? { lt: filters.to } : {}),
          },
        }
      : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(filters.type || filters.excludeArchivedCategories
      ? {
          category: {
            ...(filters.type ? { type: filters.type } : {}),
            ...(filters.excludeArchivedCategories ? { archived: false } : {}),
          },
        }
      : {}),
    ...(filters.vendorId ? { vendorId: filters.vendorId } : {}),
    ...(filters.currency ? { currency: filters.currency } : {}),
  };
}

export async function getCostEntries(filters: CostFilters = {}): Promise<CostEntryDto[]> {
  const entries = await prisma.costEntry.findMany({
    where: buildWhere(filters),
    include: { category: true, vendor: true, _count: { select: { attachments: true } } },
    orderBy: { date: "desc" },
  });

  return entries.map((e) => ({
    id: e.id,
    date: e.date,
    categoryId: e.categoryId,
    categoryName: e.category.name,
    categoryType: e.category.type,
    categoryArchived: e.category.archived,
    vendorId: e.vendorId,
    vendorName: e.vendor?.name ?? null,
    invoiceNumber: e.invoiceNumber,
    amount: toNumber(e.amount),
    currency: e.currency,
    notes: e.notes,
    attachmentCount: e._count.attachments,
  }));
}

export interface CostSummary {
  fixedTotal: CurrencyAmounts;
  directTotal: CurrencyAmounts;
  total: CurrencyAmounts;
  byCategory: { categoryId: string; name: string; type: "FIXED" | "DIRECT"; total: CurrencyAmounts }[];
}

export async function getCostSummary(range?: { start: Date; end: Date }, vendorId?: string): Promise<CostSummary> {
  const categories = await prisma.costCategory.findMany({
    include: {
      entries: {
        where: {
          archived: false,
          ...(range ? { date: { gte: range.start, lt: range.end } } : {}),
          ...(vendorId ? { vendorId } : {}),
        },
        select: { amount: true, currency: true },
      },
    },
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }],
  });

  const byCategory = categories.map((c) => {
    const total = zeroAmounts();
    for (const e of c.entries) total[e.currency] += toNumber(e.amount);
    return { categoryId: c.id, name: c.name, type: c.type, archived: c.archived, total };
  });

  // Totals include every category, archived or not, so archiving a category
  // never changes the money reported; archived categories are only dropped
  // from the per-category breakdown below.
  const fixedTotal = zeroAmounts();
  const directTotal = zeroAmounts();
  for (const c of byCategory) {
    const target = c.type === "FIXED" ? fixedTotal : directTotal;
    target.CAD += c.total.CAD;
    target.USD += c.total.USD;
  }
  const total: CurrencyAmounts = { CAD: fixedTotal.CAD + directTotal.CAD, USD: fixedTotal.USD + directTotal.USD };

  return {
    fixedTotal,
    directTotal,
    total,
    byCategory: byCategory
      .filter((c) => !c.archived)
      .map((c) => ({ categoryId: c.categoryId, name: c.name, type: c.type, total: c.total })),
  };
}

export interface CostPerMetrics {
  hours: number;
  miles: number;
  fixedTotal: CurrencyAmounts;
  directTotal: CurrencyAmounts;
  total: CurrencyAmounts;
  fixedCostPerHour: CurrencyRates;
  directCostPerHour: CurrencyRates;
  totalCostPerHour: CurrencyRates;
  directCostPerMile: CurrencyRates;
  totalCostPerMile: CurrencyRates;
}

export async function getCostPerMetrics(range?: { start: Date; end: Date }, vendorId?: string): Promise<CostPerMetrics> {
  const [summary, flying] = await Promise.all([getCostSummary(range, vendorId), getTripHoursAndMiles(range)]);

  const div = (numerator: number, denominator: number) => (denominator > 0 ? numerator / denominator : null);
  const perHour = (amt: CurrencyAmounts): CurrencyRates => ({ CAD: div(amt.CAD, flying.hours), USD: div(amt.USD, flying.hours) });
  const perMile = (amt: CurrencyAmounts): CurrencyRates => ({ CAD: div(amt.CAD, flying.miles), USD: div(amt.USD, flying.miles) });

  return {
    hours: flying.hours,
    miles: flying.miles,
    fixedTotal: summary.fixedTotal,
    directTotal: summary.directTotal,
    total: summary.total,
    fixedCostPerHour: perHour(summary.fixedTotal),
    directCostPerHour: perHour(summary.directTotal),
    totalCostPerHour: perHour(summary.total),
    directCostPerMile: perMile(summary.directTotal),
    totalCostPerMile: perMile(summary.total),
  };
}

export interface MonthlyGridRow {
  /** Sequential bucket index within the grid (0-based); -1 for the total row. */
  monthIndex: number;
  monthLabel: string;
  hours: number;
  miles: number;
  byCategory: Record<string, number>;
  fixedTotal: number;
  directTotal: number;
  total: number;
}

export interface MonthlyGrid {
  categories: { id: string; name: string; type: "FIXED" | "DIRECT" }[];
  rows: MonthlyGridRow[];
  yearTotal: MonthlyGridRow;
  currency: Currency;
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Half-open UTC range [start, end). */
export interface DateRange {
  start: Date;
  end: Date;
}

/**
 * Monthly cost/flying grid. Accepts either a calendar year or an arbitrary
 * date range; a range is bucketed into calendar months, and entries/legs are
 * only counted when they fall inside the range (so a mid-month start or end
 * yields a partial month).
 */
export async function getMonthlySummaryGrid(
  yearOrRange: number | DateRange,
  options: { currency?: Currency; vendorId?: string; excludeArchivedCategories?: boolean } = {}
): Promise<MonthlyGrid> {
  const currency = options.currency ?? "CAD";
  const { start, end } =
    typeof yearOrRange === "number"
      ? { start: new Date(Date.UTC(yearOrRange, 0, 1)), end: new Date(Date.UTC(yearOrRange + 1, 0, 1)) }
      : yearOrRange;

  // With excludeArchivedCategories, archived categories lose both their
  // column and their spending, so the grid's totals still add up.
  const categories = await prisma.costCategory.findMany({
    where: options.excludeArchivedCategories ? { archived: false } : undefined,
    orderBy: [{ type: "asc" }, { sortOrder: "asc" }],
  });

  const [entries, legs] = await Promise.all([
    prisma.costEntry.findMany({
      where: {
        archived: false,
        date: { gte: start, lt: end },
        currency,
        ...(options.vendorId ? { vendorId: options.vendorId } : {}),
        ...(options.excludeArchivedCategories ? { category: { archived: false } } : {}),
      },
      select: { date: true, categoryId: true, amount: true },
    }),
    // Bucketed by leg date, not Trip.date -- Trip.date is just the earliest
    // leg's date, so a multi-leg trip straddling two months would otherwise
    // dump its entire total into whichever month it started in.
    prisma.tripLeg.findMany({
      where: { trip: { archived: false, isSimulator: false }, date: { gte: start, lt: end } },
      select: { date: true, hours: true, miles: true },
    }),
  ]);

  // Month buckets from the range's first month through the month holding its
  // last day (end is exclusive).
  const firstYear = start.getUTCFullYear();
  const firstMonth = start.getUTCMonth();
  const lastDay = new Date(Math.max(start.getTime(), end.getTime() - 1));
  const bucketCount = Math.max(1, (lastDay.getUTCFullYear() - firstYear) * 12 + lastDay.getUTCMonth() - firstMonth + 1);
  const spansYears = lastDay.getUTCFullYear() !== firstYear;
  const bucketOf = (d: Date) => (d.getUTCFullYear() - firstYear) * 12 + d.getUTCMonth() - firstMonth;

  const rows: MonthlyGridRow[] = Array.from({ length: bucketCount }, (_, i) => {
    const absMonth = firstMonth + i;
    const y = firstYear + Math.floor(absMonth / 12);
    const label = MONTH_LABELS[absMonth % 12];
    return {
      monthIndex: i,
      monthLabel: spansYears ? `${label} ${y}` : label,
      hours: 0,
      miles: 0,
      byCategory: Object.fromEntries(categories.map((c) => [c.id, 0])),
      fixedTotal: 0,
      directTotal: 0,
      total: 0,
    };
  });

  const categoryTypeById = new Map(categories.map((c) => [c.id, c.type]));

  for (const entry of entries) {
    const row = rows[bucketOf(entry.date)];
    if (!row) continue;
    const amount = toNumber(entry.amount);
    row.byCategory[entry.categoryId] = (row.byCategory[entry.categoryId] ?? 0) + amount;
    if (categoryTypeById.get(entry.categoryId) === "FIXED") row.fixedTotal += amount;
    else row.directTotal += amount;
    row.total += amount;
  }

  for (const leg of legs) {
    const row = rows[bucketOf(leg.date)];
    if (!row) continue;
    row.hours += toNumber(leg.hours);
    row.miles += leg.miles;
  }

  const yearTotal: MonthlyGridRow = {
    monthIndex: -1,
    monthLabel: "Total",
    hours: rows.reduce((s, r) => s + r.hours, 0),
    miles: rows.reduce((s, r) => s + r.miles, 0),
    byCategory: Object.fromEntries(
      categories.map((c) => [c.id, rows.reduce((s, r) => s + (r.byCategory[c.id] ?? 0), 0)])
    ),
    fixedTotal: rows.reduce((s, r) => s + r.fixedTotal, 0),
    directTotal: rows.reduce((s, r) => s + r.directTotal, 0),
    total: rows.reduce((s, r) => s + r.total, 0),
  };

  return {
    categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
    rows,
    yearTotal,
    currency,
  };
}

/** Earliest and latest dates with cost entries or flown legs, or null if there is no data. */
export async function getActivityDateBounds(): Promise<{ min: Date; max: Date } | null> {
  const [entries, legs] = await Promise.all([
    prisma.costEntry.aggregate({ where: { archived: false }, _min: { date: true }, _max: { date: true } }),
    prisma.tripLeg.aggregate({ where: { trip: { archived: false } }, _min: { date: true }, _max: { date: true } }),
  ]);
  const mins = [entries._min.date, legs._min.date].filter((d): d is Date => d !== null);
  const maxs = [entries._max.date, legs._max.date].filter((d): d is Date => d !== null);
  if (mins.length === 0 || maxs.length === 0) return null;
  return {
    min: new Date(Math.min(...mins.map((d) => d.getTime()))),
    max: new Date(Math.max(...maxs.map((d) => d.getTime()))),
  };
}
