import { Document, Page, Text, View } from "@react-pdf/renderer";

import { pdfStyles as s } from "@/lib/pdf/styles";
import { formatDateTime } from "@/lib/format";
import type { MonthlyGrid, MonthlyGridRow } from "@/lib/costs";

interface MonthlySummaryReportProps {
  aircraftTailNumber: string;
  rangeLabel: string;
  vendorName: string | null;
  grids: MonthlyGrid[];
  generatedAt: Date;
}

// At most 12 month columns fit legibly on a landscape page; longer ranges are
// split across several pages, with the range total on the last one.
const MONTHS_PER_PAGE = 12;
const CATEGORY_COL = "17%";
const MONTH_COL = "6%";
const TOTAL_COL = "11%";
const BOLD = { fontFamily: "Helvetica-Bold" as const };

function money(n: number | null | undefined) {
  if (n === null || n === undefined) return "—";
  return n.toLocaleString("en-CA", { maximumFractionDigits: 0 });
}

function perUnit(n: number | null) {
  if (n === null) return "—";
  return n.toLocaleString("en-CA", { maximumFractionDigits: 2 });
}

function metrics(row: { hours: number; miles: number; fixedTotal: number; directTotal: number; total: number }) {
  const div = (n: number, d: number) => (d > 0 ? n / d : null);
  return {
    directCostPerHour: div(row.directTotal, row.hours),
    fixedCostPerHour: div(row.fixedTotal, row.hours),
    totalCostPerHour: div(row.total, row.hours),
    directCostPerMile: div(row.directTotal, row.miles),
    totalCostPerMile: div(row.total, row.miles),
  };
}

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out.length > 0 ? out : [[]];
}

function Footer({ text }: { text: string }) {
  return (
    <View style={s.footer} fixed>
      <Text>{text}</Text>
      <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
    </View>
  );
}

function MonthlySummaryReport({ aircraftTailNumber, rangeLabel, vendorName, grids, generatedAt }: MonthlySummaryReportProps) {
  const footerText = `${aircraftTailNumber} · Monthly Cost Summary · ${rangeLabel}`;

  function costPages(grid: MonthlyGrid) {
    const fixedCategories = grid.categories.filter((c) => c.type === "FIXED");
    const directCategories = grid.categories.filter((c) => c.type === "DIRECT");
    const pages = chunk(grid.rows, MONTHS_PER_PAGE);

    return pages.map((months, pageIdx) => {
      const isLast = pageIdx === pages.length - 1;

      function categoryRow(id: string, name: string) {
        return (
          <View key={id} style={s.tableRow} wrap={false}>
            <Text style={[s.td, { width: CATEGORY_COL }]}>{name}</Text>
            {months.map((row) => (
              <Text key={row.monthIndex} style={[s.tdRight, { width: MONTH_COL }]}>
                {money(row.byCategory[id])}
              </Text>
            ))}
            {isLast && <Text style={[s.tdRight, { width: TOTAL_COL }]}>{money(grid.yearTotal.byCategory[id])}</Text>}
          </View>
        );
      }

      function subtotalRow(label: string, pick: (row: MonthlyGridRow) => number, strong = false) {
        return (
          <View
            key={label}
            style={[s.tableRow, strong ? { borderTopWidth: 1, borderTopColor: "#171717" } : { borderTopWidth: 0.5, borderTopColor: "#a3a3a3" }]}
            wrap={false}
          >
            <Text style={[s.td, { width: CATEGORY_COL }, BOLD]}>{label}</Text>
            {months.map((row) => (
              <Text key={row.monthIndex} style={[s.tdRight, { width: MONTH_COL }, BOLD]}>
                {money(pick(row))}
              </Text>
            ))}
            {isLast && <Text style={[s.tdRight, { width: TOTAL_COL }, BOLD]}>{money(pick(grid.yearTotal))}</Text>}
          </View>
        );
      }

      return (
        <Page key={`${grid.currency}-cost-${pageIdx}`} size="LETTER" orientation="landscape" style={s.page}>
          <View style={s.headerBlock}>
            <Text style={s.title}>Monthly Cost Summary — {grid.currency}</Text>
            <Text style={s.subtitle}>
              {rangeLabel}
              {pages.length > 1 ? ` · Part ${pageIdx + 1} of ${pages.length}` : ""}
            </Text>
            <View style={s.metaGrid}>
              <View style={s.metaItem}>
                <Text style={s.metaLabel}>Aircraft</Text>
                <Text style={s.metaValue}>{aircraftTailNumber}</Text>
              </View>
              <View style={s.metaItem}>
                <Text style={s.metaLabel}>Vendor</Text>
                <Text style={s.metaValue}>{vendorName ?? "All vendors"}</Text>
              </View>
              <View style={s.metaItem}>
                <Text style={s.metaLabel}>Currency</Text>
                <Text style={s.metaValue}>{grid.currency}</Text>
              </View>
              <View style={s.metaItem}>
                <Text style={s.metaLabel}>Generated</Text>
                <Text style={s.metaValue}>{formatDateTime(generatedAt)}</Text>
              </View>
            </View>
          </View>

          <View style={s.table}>
            <View style={s.tableHeaderRow}>
              <Text style={[s.th, { width: CATEGORY_COL }]}>Category</Text>
              {months.map((row) => (
                <Text key={row.monthIndex} style={[s.th, { width: MONTH_COL, textAlign: "right" }]}>
                  {row.monthLabel}
                </Text>
              ))}
              {isLast && <Text style={[s.th, { width: TOTAL_COL, textAlign: "right" }]}>Total</Text>}
            </View>

            {fixedCategories.map((c) => categoryRow(c.id, c.name))}
            {subtotalRow("Fixed total", (row) => row.fixedTotal)}

            {directCategories.map((c) => categoryRow(c.id, c.name))}
            {subtotalRow("Direct total", (row) => row.directTotal)}

            {subtotalRow("Grand total", (row) => row.total, true)}
          </View>

          <Footer text={footerText} />
        </Page>
      );
    });
  }

  function activityPage(grid: MonthlyGrid) {
    const m = metrics(grid.yearTotal);
    return (
      <Page key={`${grid.currency}-activity`} size="LETTER" style={s.page}>
        <Text style={s.sectionTitle}>Flying Activity &amp; Cost-per-Unit — {grid.currency}</Text>
        <View style={s.table}>
          <View style={s.tableHeaderRow}>
            <Text style={[s.th, { width: "14%" }]}>Month</Text>
            <Text style={[s.th, { width: "12%" }]}>Hours</Text>
            <Text style={[s.th, { width: "12%" }]}>Miles</Text>
            <Text style={[s.th, { width: "15%" }]}>Direct $/hr</Text>
            <Text style={[s.th, { width: "15%" }]}>Fixed $/hr</Text>
            <Text style={[s.th, { width: "16%" }]}>Total $/hr</Text>
            <Text style={[s.th, { width: "16%" }]}>Total $/mi</Text>
          </View>
          {grid.rows.map((row) => {
            const rm = metrics(row);
            return (
              <View key={row.monthIndex} style={s.tableRow} wrap={false}>
                <Text style={[s.td, { width: "14%" }]}>{row.monthLabel}</Text>
                <Text style={[s.tdRight, { width: "12%" }]}>{row.hours.toFixed(1)}</Text>
                <Text style={[s.tdRight, { width: "12%" }]}>{money(row.miles)}</Text>
                <Text style={[s.tdRight, { width: "15%" }]}>{perUnit(rm.directCostPerHour)}</Text>
                <Text style={[s.tdRight, { width: "15%" }]}>{perUnit(rm.fixedCostPerHour)}</Text>
                <Text style={[s.tdRight, { width: "16%" }]}>{perUnit(rm.totalCostPerHour)}</Text>
                <Text style={[s.tdRight, { width: "16%" }]}>{perUnit(rm.totalCostPerMile)}</Text>
              </View>
            );
          })}
          <View style={[s.tableRow, { borderTopWidth: 1, borderTopColor: "#171717" }]} wrap={false}>
            <Text style={[s.td, { width: "14%" }, BOLD]}>Total</Text>
            <Text style={[s.tdRight, { width: "12%" }, BOLD]}>{grid.yearTotal.hours.toFixed(1)}</Text>
            <Text style={[s.tdRight, { width: "12%" }, BOLD]}>{money(grid.yearTotal.miles)}</Text>
            <Text style={[s.tdRight, { width: "15%" }, BOLD]}>{perUnit(m.directCostPerHour)}</Text>
            <Text style={[s.tdRight, { width: "15%" }, BOLD]}>{perUnit(m.fixedCostPerHour)}</Text>
            <Text style={[s.tdRight, { width: "16%" }, BOLD]}>{perUnit(m.totalCostPerHour)}</Text>
            <Text style={[s.tdRight, { width: "16%" }, BOLD]}>{perUnit(m.totalCostPerMile)}</Text>
          </View>
        </View>

        <Footer text={footerText} />
      </Page>
    );
  }

  return (
    <Document title={`Monthly Cost Summary ${rangeLabel}`}>
      {grids.flatMap((grid) => [...costPages(grid), activityPage(grid)])}
    </Document>
  );
}

export { MonthlySummaryReport };
