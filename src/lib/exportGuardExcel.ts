import ExcelJS from "exceljs";
import type { GuardMonitoringMetrics, MonitoringRecord } from "@/api/guardApi";

const BRAND_BLUE = "0053CC";
const HEADER_DARK = "0F172A";
const SUBHEADER_BG = "EFF6FF";
const SUBHEADER_TEXT = "1E3A8A";
const ZEBRA_BG = "F8FAFC";
const BORDER_COLOR = "E2E8F0";

const thinBorder: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: BORDER_COLOR } },
  left: { style: "thin", color: { argb: BORDER_COLOR } },
  bottom: { style: "thin", color: { argb: BORDER_COLOR } },
  right: { style: "thin", color: { argb: BORDER_COLOR } },
};

function triggerDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function getTimestampSlug() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
}

function getTabLabel(tab: "entries" | "exits" | "inside" | "history") {
  switch (tab) {
    case "entries":
      return "Recent Entries";
    case "exits":
      return "Recent Exits";
    case "inside":
      return "Vehicles Currently Inside";
    case "history":
      return "Access History";
  }
}

export async function exportGuardMonitoringToExcel(
  records: MonitoringRecord[],
  metrics: GuardMonitoringMetrics,
  filters: {
    tab: "entries" | "exits" | "inside" | "history";
    vehicleType: string;
    date: string;
    search: string;
  }
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SmartPark Guard Portal";
  workbook.created = new Date();

  const tabLabel = getTabLabel(filters.tab);
  const worksheet = workbook.addWorksheet(tabLabel.slice(0, 31), {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true },
  });

  const columns: { header: string; width: number; align?: "left" | "center" | "right" }[] =
    filters.tab === "history"
      ? [
          { header: "#", width: 7, align: "center" },
          { header: "Owner / Driver", width: 24, align: "left" },
          { header: "Plate No.", width: 16, align: "left" },
          { header: "Action", width: 14, align: "center" },
          { header: "Date & Time", width: 24, align: "left" },
          { header: "Result", width: 16, align: "center" },
        ]
      : filters.tab === "exits"
      ? [
          { header: "#", width: 7, align: "center" },
          { header: "Owner / Driver", width: 24, align: "left" },
          { header: "Plate No.", width: 16, align: "left" },
          { header: "Vehicle Type", width: 15, align: "center" },
          { header: "Exit Time", width: 24, align: "left" },
          { header: "Duration", width: 16, align: "center" },
          { header: "Guard", width: 22, align: "left" },
        ]
      : filters.tab === "entries"
      ? [
          { header: "#", width: 7, align: "center" },
          { header: "Owner / Driver", width: 24, align: "left" },
          { header: "Plate No.", width: 16, align: "left" },
          { header: "Vehicle Type", width: 15, align: "center" },
          { header: "Entry Time", width: 24, align: "left" },
          { header: "Registration Source", width: 22, align: "center" },
          { header: "Guard", width: 22, align: "left" },
        ]
      : [
          { header: "#", width: 7, align: "center" },
          { header: "Owner / Driver", width: 24, align: "left" },
          { header: "Plate No.", width: 16, align: "left" },
          { header: "Vehicle Type", width: 15, align: "center" },
          { header: "Entry Time", width: 24, align: "left" },
          { header: "Guard", width: 22, align: "left" },
        ];

  const lastColLetter = String.fromCharCode(64 + columns.length);
  worksheet.views = [{ state: "frozen", ySplit: 7 }];

  const generatedAt = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  // Row 1: Branded Title Banner
  worksheet.mergeCells(`A1:${lastColLetter}1`);
  const titleCell = worksheet.getCell("A1");
  titleCell.value = `SMARTPARK — GATE MONITORING (${tabLabel.toUpperCase()})`;
  titleCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND_BLUE } };
  titleCell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(1).height = 34;

  // Row 2: Subtitle / Filters
  worksheet.mergeCells(`A2:${lastColLetter}2`);
  const subCell = worksheet.getCell("A2");
  subCell.value = `Generated: ${generatedAt}   |   Vehicle: ${filters.vehicleType}   |   Date: ${filters.date || "All Dates"}   |   Search: ${filters.search.trim() || "None"}`;
  subCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: SUBHEADER_TEXT } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SUBHEADER_BG } };
  subCell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(2).height = 22;

  worksheet.getRow(3).height = 8;
  worksheet.getRow(4).height = 18;
  worksheet.getRow(5).height = 26;
  worksheet.getRow(6).height = 10;

  // Row 4-5: Summary KPI Cards (4 cards across columns)
  const cardDefs = [
    { start: "A", end: "B", label: "ENTRIES TODAY", value: metrics.entriesToday, color: BRAND_BLUE },
    { start: "C", end: "D", label: "EXITS TODAY", value: metrics.exitsToday, color: "D97706" },
    { start: "E", end: "E", label: "CURRENTLY INSIDE", value: metrics.currentlyInside, color: "059669" },
    { start: "F", end: lastColLetter, label: "EXPORTED ROWS", value: records.length, color: HEADER_DARK },
  ];

  for (const card of cardDefs) {
    if (card.start !== card.end) {
      worksheet.mergeCells(`${card.start}4:${card.end}4`);
      worksheet.mergeCells(`${card.start}5:${card.end}5`);
    }

    const lbl = worksheet.getCell(`${card.start}4`);
    lbl.value = card.label;
    lbl.font = { name: "Calibri", size: 9, bold: true, color: { argb: "475569" } };
    lbl.alignment = { horizontal: "center", vertical: "middle" };
    lbl.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA_BG } };

    const val = worksheet.getCell(`${card.start}5`);
    val.value = card.value;
    val.font = { name: "Calibri", size: 15, bold: true, color: { argb: card.color } };
    val.alignment = { horizontal: "center", vertical: "middle" };
    val.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF" } };

    const colsToBorder = card.start === card.end ? [card.start] : [card.start, card.end];
    for (const c of colsToBorder) {
      worksheet.getCell(`${c}4`).border = {
        top: { style: "thin", color: { argb: "CBD5E1" } },
        left: { style: "thin", color: { argb: "CBD5E1" } },
        right: { style: "thin", color: { argb: "CBD5E1" } },
      };
      worksheet.getCell(`${c}5`).border = {
        bottom: { style: "thin", color: { argb: "CBD5E1" } },
        left: { style: "thin", color: { argb: "CBD5E1" } },
        right: { style: "thin", color: { argb: "CBD5E1" } },
      };
    }
  }

  // Row 7: Table Headers
  const headerRow = worksheet.getRow(7);
  headerRow.height = 26;
  columns.forEach((col, idx) => {
    const colIndex = idx + 1;
    worksheet.getColumn(colIndex).width = col.width;
    const cell = headerRow.getCell(colIndex);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 10.5, bold: true, color: { argb: "FFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_DARK } };
    cell.alignment = { horizontal: col.align || "left", vertical: "middle" };
    cell.border = {
      top: { style: "thin", color: { argb: HEADER_DARK } },
      bottom: { style: "medium", color: { argb: BRAND_BLUE } },
      left: { style: "thin", color: { argb: "334155" } },
      right: { style: "thin", color: { argb: "334155" } },
    };
  });

  worksheet.autoFilter = { from: "A7", to: `${lastColLetter}7` };

  if (records.length === 0) {
    worksheet.mergeCells(`A8:${lastColLetter}8`);
    const emptyCell = worksheet.getCell("A8");
    emptyCell.value = "No matching gate monitoring records found.";
    emptyCell.font = { name: "Calibri", size: 10.5, italic: true, color: { argb: "64748B" } };
    emptyCell.alignment = { horizontal: "center", vertical: "middle" };
    worksheet.getRow(8).height = 28;
  } else {
    records.forEach((item, index) => {
      const rowNum = 8 + index;
      const row = worksheet.getRow(rowNum);
      row.height = 22;
      const baseBg = index % 2 === 1 ? ZEBRA_BG : "FFFFFF";

      if (filters.tab === "history") {
        row.values = [
          index + 1,
          item.owner,
          item.plate,
          item.action || "ENTRY",
          item.timeOrDate,
          item.result || "GRANTED",
        ];
      } else if (filters.tab === "exits") {
        row.values = [
          index + 1,
          item.owner,
          item.plate,
          item.vehicleType || "Car",
          item.timeOrDate,
          item.duration || "--",
          item.guard || "Guard Santos",
        ];
      } else if (filters.tab === "entries") {
        row.values = [
          index + 1,
          item.owner,
          item.plate,
          item.vehicleType || "Car",
          item.timeOrDate,
          item.registrationSource || "User registration",
          item.guard || "Guard Santos",
        ];
      } else {
        row.values = [
          index + 1,
          item.owner,
          item.plate,
          item.vehicleType || "Car",
          item.timeOrDate,
          item.guard || "Guard Santos",
        ];
      }

      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const align = columns[colNumber - 1]?.align || "left";
        cell.font = {
          name: "Calibri",
          size: 10,
          bold: colNumber === 3,
          color: { argb: colNumber === 3 ? BRAND_BLUE : "1E293B" },
        };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: baseBg } };
        cell.border = thinBorder;
        cell.alignment = { horizontal: align, vertical: "middle" };
      });

      if (filters.tab === "history") {
        const actionCell = row.getCell(4);
        const isEntry = item.action === "ENTRY";
        actionCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: isEntry ? "D1FAE5" : "FEE2E2" },
        };
        actionCell.font = {
          name: "Calibri",
          size: 10,
          bold: true,
          color: { argb: isEntry ? "065F46" : "991B1B" },
        };

        const resultCell = row.getCell(6);
        const isGranted = item.result === "GRANTED";
        resultCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: isGranted ? "D1FAE5" : "FEE2E2" },
        };
        resultCell.font = {
          name: "Calibri",
          size: 10,
          bold: true,
          color: { argb: isGranted ? "065F46" : "991B1B" },
        };
      } else {
        const typeCell = row.getCell(4);
        const isMotor = (item.vehicleType || "Car").toLowerCase().includes("motor");
        typeCell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: isMotor ? "FEF3C7" : "DBEAFE" },
        };
        typeCell.font = {
          name: "Calibri",
          size: 10,
          bold: true,
          color: { argb: isMotor ? "B45309" : "1D4ED8" },
        };

        if (filters.tab === "entries") {
          const sourceCell = row.getCell(6);
          const isGateReg = (item.registrationSource || "").toLowerCase().includes("gate");
          sourceCell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: isGateReg ? "F3E8FF" : "DBEAFE" },
          };
          sourceCell.font = {
            name: "Calibri",
            size: 10,
            bold: true,
            color: { argb: isGateReg ? "6B21A8" : "1D4ED8" },
          };
        }
      }
    });
  }

  const footerRowNum = 8 + Math.max(records.length, 1) + 1;
  worksheet.mergeCells(`A${footerRowNum}:${lastColLetter}${footerRowNum}`);
  const footerCell = worksheet.getCell(`A${footerRowNum}`);
  footerCell.value = `SmartPark Guard Portal  •  Total Records Exported: ${records.length}`;
  footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "64748B" } };
  footerCell.alignment = { horizontal: "right", vertical: "middle" };

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer as ArrayBuffer, `SmartPark_GateMonitoring_${filters.tab}_${getTimestampSlug()}.xlsx`);
}
