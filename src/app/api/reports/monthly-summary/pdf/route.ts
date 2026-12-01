import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";

import { loadMonthlySummaryReport, monthlySummaryFilename } from "@/lib/report-data";
import { MonthlySummaryReport } from "@/lib/pdf/monthly-summary-report";

export async function GET(request: NextRequest) {
  const data = await loadMonthlySummaryReport(new URL(request.url).searchParams);

  const buffer = await renderToBuffer(
    MonthlySummaryReport({
      aircraftTailNumber: data.aircraftTailNumber,
      rangeLabel: data.range.label,
      vendorName: data.vendorName,
      grids: data.grids,
      generatedAt: new Date(),
    })
  );

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${monthlySummaryFilename(data, "pdf")}"`,
    },
  });
}
