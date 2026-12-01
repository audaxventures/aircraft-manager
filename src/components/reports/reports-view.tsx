"use client";

import { FileSpreadsheet, FileText, FileBarChart } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MonthlySummaryGrid } from "@/components/reports/monthly-summary-grid";
import { MonthlyTrendChart, type MonthlyTrendPoint } from "@/components/reports/monthly-trend-chart";
import { CategoryBreakdown } from "@/components/reports/category-breakdown";
import type { MonthlyGrid } from "@/lib/costs";

interface ReportsViewProps {
  grids: MonthlyGrid[];
  rangeLabel: string;
  vendorName: string | null;
  exportQuery: string;
}

function ReportsView({ grids, rangeLabel, vendorName, exportQuery }: ReportsViewProps) {
  const subtitle = (currency: string) => [rangeLabel, currency, vendorName].filter(Boolean).join(" · ");

  return (
    <div className="space-y-8">
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" asChild>
          <a href={`/api/reports/monthly-summary/xlsx?${exportQuery}`}>
            <FileSpreadsheet /> XLSX
          </a>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <a href={`/api/reports/monthly-summary/pdf?${exportQuery}`} target="_blank" rel="noreferrer">
            <FileText /> PDF
          </a>
        </Button>
      </div>

      {grids.map((grid) => {
        const trendData: MonthlyTrendPoint[] = grid.rows.map((r) => ({
          month: r.monthLabel,
          fixed: r.fixedTotal,
          direct: r.directTotal,
        }));
        return (
          <div key={grid.currency} className="space-y-6">
            <MonthlySummaryGrid
              grid={grid}
              title={grids.length > 1 ? `Monthly Summary — ${grid.currency}` : "Monthly Summary"}
              description={subtitle(grid.currency)}
              icon={FileBarChart}
            />

            <section className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-lg border bg-card p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-medium text-foreground">Monthly trend ({grid.currency})</h2>
                <MonthlyTrendChart data={trendData} />
              </div>
              <div className="rounded-lg border bg-card p-4 shadow-sm">
                <h2 className="mb-3 text-sm font-medium text-foreground">Cost by category ({grid.currency})</h2>
                <CategoryBreakdown
                  categories={grid.categories.map((c) => ({
                    name: c.name,
                    type: c.type,
                    total: grid.yearTotal.byCategory[c.id] ?? 0,
                  }))}
                  colorful
                />
              </div>
            </section>
          </div>
        );
      })}
    </div>
  );
}

export { ReportsView };
