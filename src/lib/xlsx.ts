// Client-side XLSX export helper. ExcelJS is loaded lazily on first export so
// it doesn't weigh down the initial page bundle.

export interface XlsxColumn<T> {
  header: string;
  accessor: (row: T) => string | number | null | undefined;
  /** Excel number format for numeric cells, e.g. "#,##0.00". */
  numFmt?: string;
  width?: number;
}

export interface XlsxSheet<T> {
  name: string;
  rows: T[];
  columns: XlsxColumn<T>[];
}

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function sanitizeSheetName(name: string) {
  return name.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || "Sheet1";
}

function autoWidth(values: (string | number | null | undefined)[]) {
  const longest = values.reduce<number>((max, v) => Math.max(max, v === null || v === undefined ? 0 : String(v).length), 0);
  return Math.min(Math.max(longest + 2, 10), 60);
}

export async function buildXlsxBlob<T>(sheets: XlsxSheet<T>[]): Promise<Blob> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "C-FPFX Aircraft Manager";
  workbook.created = new Date();

  for (const def of sheets) {
    const sheet = workbook.addWorksheet(sanitizeSheetName(def.name), { views: [{ state: "frozen", ySplit: 1 }] });
    const data = def.rows.map((row) => def.columns.map((c) => c.accessor(row) ?? ""));

    sheet.columns = def.columns.map((c, i) => ({
      header: c.header,
      width: c.width ?? autoWidth([c.header, ...data.map((r) => r[i])]),
      ...(c.numFmt ? { style: { numFmt: c.numFmt } } : {}),
    }));
    sheet.getRow(1).font = { bold: true };
    for (const values of data) sheet.addRow(values);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadXlsx<T>(filename: string, sheetName: string, rows: T[], columns: XlsxColumn<T>[]) {
  const blob = await buildXlsxBlob([{ name: sheetName, rows, columns }]);
  downloadBlob(filename, blob);
}
