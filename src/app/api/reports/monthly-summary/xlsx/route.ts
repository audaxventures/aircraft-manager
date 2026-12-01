import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";

import { loadMonthlySummaryReport, monthlySummaryFilename } from "@/lib/report-data";
import type { MonthlyGrid, MonthlyGridRow } from "@/lib/costs";

const MONEY = "#,##0.00";

function perUnit(n: number, d: number) {
  return d > 0 ? n / d : null;
}

/**
 * Writes one currency's monthly grid starting at `startRow`, mirroring the
 * on-screen table (months down, categories across). Returns the next free row.
 */
function writeGrid(sheet: ExcelJS.Worksheet, grid: MonthlyGrid, startRow: number, heading: string): number {
  const fixed = grid.categories.filter((c) => c.type === "FIXED");
  const direct = grid.categories.filter((c) => c.type === "DIRECT");

  const headers = [
    "Month",
    "Hours",
    "Miles",
    ...fixed.map((c) => c.name),
    "Fixed total",
    ...direct.map((c) => c.name),
    "Direct total",
    "Total",
    "Direct $/hr",
    "Fixed $/hr",
    "Total $/hr",
    "Direct $/mi",
    "Total $/mi",
  ];

  const titleRow = sheet.getRow(startRow);
  titleRow.getCell(1).value = heading;
  titleRow.font = { bold: true, size: 13 };

  const headerRow = sheet.getRow(startRow + 1);
  headers.forEach((h, i) => (headerRow.getCell(i + 1).value = h));
  headerRow.font = { bold: true };
  headerRow.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };

  function values(row: MonthlyGridRow) {
    return [
      row.monthLabel,
      row.hours,
      row.miles,
      ...fixed.map((c) => row.byCategory[c.id] ?? 0),
      row.fixedTotal,
      ...direct.map((c) => row.byCategory[c.id] ?? 0),
      row.directTotal,
      row.total,
      perUnit(row.directTotal, row.hours),
      perUnit(row.fixedTotal, row.hours),
      perUnit(row.total, row.hours),
      perUnit(row.directTotal, row.miles),
      perUnit(row.total, row.miles),
    ];
  }

  let r = startRow + 2;
  for (const row of [...grid.rows, grid.yearTotal]) {
    const excelRow = sheet.getRow(r);
    values(row).forEach((v, i) => {
      const cell = excelRow.getCell(i + 1);
      cell.value = v;
      if (i === 1) cell.numFmt = "0.0";
      else if (i === 2) cell.numFmt = "#,##0";
      else if (i > 2) cell.numFmt = MONEY;
    });
    if (row.monthIndex === -1) {
      excelRow.font = { bold: true };
      excelRow.border = { top: { style: "thin" } };
    }
    r++;
  }

  return r + 1;
}

export async function GET(request: NextRequest) {
  const data = await loadMonthlySummaryReport(new URL(request.url).searchParams);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "C-FPFX Aircraft Manager";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Monthly Summary");

  sheet.getCell("A1").value = "Monthly Cost Summary";
  sheet.getCell("A1").font = { bold: true, size: 15 };
  sheet.getCell("A2").value = [
    data.aircraftTailNumber,
    data.range.label,
    data.vendorName ? `Vendor: ${data.vendorName}` : "All vendors",
    `Generated ${new Date().toISOString().slice(0, 10)}`,
  ].join(" · ");
  sheet.getCell("A2").font = { italic: true, size: 9, color: { argb: "FF737373" } };

  let row = 4;
  for (const grid of data.grids) {
    row = writeGrid(sheet, grid, row, `${grid.currency}`);
  }

  const columnCount = (data.grids[0]?.categories.length ?? 0) + 11;
  sheet.getColumn(1).width = 14;
  for (let i = 2; i <= columnCount; i++) sheet.getColumn(i).width = 14;

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${monthlySummaryFilename(data, "xlsx")}"`,
    },
  });
}
