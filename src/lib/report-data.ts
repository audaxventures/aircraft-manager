import { getActivityDateBounds, getMonthlySummaryGrid, type MonthlyGrid } from "@/lib/costs";
import { getPrimaryAircraft } from "@/lib/aircraft";
import { prisma } from "@/lib/db";
import {
  currenciesFor,
  parseReportCurrency,
  rangeToParams,
  resolveReportRange,
  type ReportCurrencyMode,
} from "@/lib/report-range";

type ParamSource = URLSearchParams | Record<string, string | undefined>;

function read(params: ParamSource, key: string): string | undefined {
  return params instanceof URLSearchParams ? params.get(key) ?? undefined : params[key];
}

export interface MonthlySummaryReportData {
  aircraftTailNumber: string;
  vendorName: string | null;
  vendorId?: string;
  currencyMode: ReportCurrencyMode;
  range: { start: Date; end: Date; label: string };
  grids: MonthlyGrid[];
  /** Query string (no leading "?") that reproduces this report for the export routes. */
  exportQuery: string;
}

/** Shared loader for the Reports page and its PDF/XLSX exports, so all three agree on range/currency/vendor. */
export async function loadMonthlySummaryReport(params: ParamSource): Promise<MonthlySummaryReportData> {
  const vendorId = read(params, "vendor") || undefined;
  const currencyMode = parseReportCurrency(read(params, "currency"));

  const [aircraft, bounds, vendor] = await Promise.all([
    getPrimaryAircraft(),
    getActivityDateBounds(),
    vendorId ? prisma.vendor.findUnique({ where: { id: vendorId }, select: { name: true } }) : Promise.resolve(null),
  ]);

  const range = resolveReportRange(
    { range: read(params, "range"), from: read(params, "from"), to: read(params, "to") },
    { fiscalStartMonth: aircraft?.fiscalYearStartMonth ?? 1, bounds }
  );

  const grids = await Promise.all(
    currenciesFor(currencyMode).map((currency) => getMonthlySummaryGrid(range, { currency, vendorId, excludeArchivedCategories: true }))
  );

  const exportQuery = new URLSearchParams({
    ...rangeToParams(range),
    currency: currencyMode,
    ...(vendorId ? { vendor: vendorId } : {}),
  }).toString();

  return {
    aircraftTailNumber: aircraft?.tailNumber ?? "—",
    vendorName: vendor?.name ?? null,
    vendorId,
    currencyMode,
    range,
    grids,
    exportQuery,
  };
}

export function monthlySummaryFilename(data: MonthlySummaryReportData, ext: "pdf" | "xlsx") {
  const { from, to } = rangeToParams(data.range);
  const currency = data.currencyMode === "BOTH" ? "CAD-USD" : data.currencyMode;
  const vendor = data.vendorName ? `-${data.vendorName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase()}` : "";
  return `monthly-cost-summary-${from}-to-${to}-${currency}${vendor}.${ext}`;
}
