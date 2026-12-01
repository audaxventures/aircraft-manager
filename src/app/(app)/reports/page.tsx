import Link from "next/link";
import { FileBarChart } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { DateRangeFilter } from "@/components/shared/date-range-filter";
import { ReportsView } from "@/components/reports/reports-view";
import { ComplianceExportPanel } from "@/components/reports/compliance-export-panel";
import { ReportsVendorFilter } from "@/components/reports/reports-vendor-filter";
import { loadMonthlySummaryReport } from "@/lib/report-data";
import type { ReportCurrencyMode } from "@/lib/report-range";
import { getPilots, getVendors } from "@/lib/settings";
import { cn } from "@/lib/utils";

interface ReportsPageProps {
  searchParams: Promise<{ range?: string; from?: string; to?: string; currency?: string; vendor?: string }>;
}

const CURRENCY_OPTIONS: { value: ReportCurrencyMode; label: string }[] = [
  { value: "CAD", label: "CAD" },
  { value: "USD", label: "USD" },
  { value: "BOTH", label: "Both" },
];

export default async function ReportsPage({ searchParams }: ReportsPageProps) {
  const params = await searchParams;

  const [report, pilots, vendors] = await Promise.all([loadMonthlySummaryReport(params), getPilots(), getVendors()]);

  function currencyHref(currency: ReportCurrencyMode) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) next.set(key, value);
    next.set("currency", currency);
    return `/reports?${next.toString()}`;
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        description="Monthly summary, trends, and exports."
        icon={FileBarChart}
        action={
          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {vendors.length > 0 && <ReportsVendorFilter vendors={vendors} />}
              <div className="flex items-center rounded-full border bg-card p-0.5" role="group" aria-label="Currency">
                {CURRENCY_OPTIONS.map((c) => (
                  <Link
                    key={c.value}
                    href={currencyHref(c.value)}
                    aria-current={c.value === report.currencyMode ? "true" : undefined}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-sm font-medium transition-colors",
                      c.value === report.currencyMode ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {c.label}
                  </Link>
                ))}
              </div>
            </div>
            <DateRangeFilter />
          </div>
        }
      />

      <div className="mb-6">
        <ComplianceExportPanel pilots={pilots} />
      </div>

      <ReportsView
        grids={report.grids}
        rangeLabel={report.range.label}
        vendorName={report.vendorName}
        exportQuery={report.exportQuery}
      />
    </div>
  );
}
