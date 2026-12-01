import { getFiscalYearRange, getMonthRange } from "@/lib/date-ranges";
import { formatDate } from "@/lib/format";
import type { Currency, DateRange } from "@/lib/costs";

const DAY_MS = 24 * 60 * 60 * 1000;

export type ReportCurrencyMode = Currency | "BOTH";

export function parseReportCurrency(value: string | null | undefined): ReportCurrencyMode {
  if (value === "USD" || value === "BOTH") return value;
  return "CAD";
}

export function currenciesFor(mode: ReportCurrencyMode): Currency[] {
  return mode === "BOTH" ? ["CAD", "USD"] : [mode];
}

export interface ReportRangeParams {
  range?: string | null;
  from?: string | null;
  to?: string | null;
}

function parseDay(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function startOfDayUtc(d: Date) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

/**
 * Resolves the Reports page's date filter (same params as the Costs page:
 * `range` preset of mtd/ytd/all, or explicit `from`/`to` days, inclusive) into
 * a bounded half-open UTC range. Unlike the Costs page, the monthly grid needs
 * a finite range, so open ends are clamped to the data's actual extent.
 */
export function resolveReportRange(
  params: ReportRangeParams,
  options: { fiscalStartMonth: number; bounds: { min: Date; max: Date } | null; now?: Date }
): DateRange & { label: string } {
  const now = options.now ?? new Date();
  const fiscal = getFiscalYearRange(now, options.fiscalStartMonth);
  const from = parseDay(params.from);
  const to = parseDay(params.to);
  const dataStart = options.bounds ? startOfDayUtc(options.bounds.min) : fiscal.start;
  const dataEnd = options.bounds
    ? new Date(Math.max(startOfDayUtc(options.bounds.max).getTime() + DAY_MS, startOfDayUtc(now).getTime() + DAY_MS))
    : fiscal.end;

  let range: DateRange;
  if (from || to) {
    range = {
      start: from ?? dataStart,
      end: to ? new Date(to.getTime() + DAY_MS) : dataEnd,
    };
    if (range.end <= range.start) range = { start: range.start, end: new Date(range.start.getTime() + DAY_MS) };
  } else if (params.range === "mtd") {
    range = getMonthRange(now.getUTCFullYear(), now.getUTCMonth());
  } else if (params.range === "all") {
    range = { start: new Date(Date.UTC(dataStart.getUTCFullYear(), dataStart.getUTCMonth(), 1)), end: dataEnd };
  } else {
    range = fiscal;
  }

  const lastDay = new Date(range.end.getTime() - DAY_MS);
  return { ...range, label: `${formatDate(range.start)} – ${formatDate(lastDay)}` };
}

export function rangeToParams(range: DateRange): { from: string; to: string } {
  return {
    from: range.start.toISOString().slice(0, 10),
    to: new Date(range.end.getTime() - DAY_MS).toISOString().slice(0, 10),
  };
}
