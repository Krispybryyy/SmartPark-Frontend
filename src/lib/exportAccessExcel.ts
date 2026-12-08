import ExcelJS from "exceljs";
import type {
  AccessHistoryItem,
  AccessMetrics,
  AccessRecordItem,
} from "@/api/accessApi";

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

function styleSummaryCard(
  worksheet: ExcelJS.Worksheet,
  range: string,
  labelCell: string,
  valueCell: string,
  label: string,
  value: number,
  valueColor: string
) {
  const [startCol, endCol] = range.split(":");
  worksheet.mergeCells(`${startCol}4:${endCol}4`);
  worksheet.mergeCells(`${startCol}5:${endCol}5`);

  const lbl = worksheet.getCell(labelCell);
  lbl.value = label;
  lbl.font = { name: "Calibri", size: 9, bold: true, color: { argb: "475569" } };
  lbl.alignment = { horizontal: "center", vertical: "middle" };
  lbl.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA_BG } };

  const val = worksheet.getCell(valueCell);
  val.value = value;
  val.font = { name: "Calibri", size: 15, bold: true, color: { argb: valueColor } };
  val.alignment = { horizontal: "center", vertical: "middle" };
  val.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF" } };

  const colLetters = [startCol, endCol];
  for (const col of colLetters) {
    worksheet.getCell(`${col}4`).border = {
      top: { style: "thin", color: { argb: "CBD5E1" } },
      left: { style: "thin", color: { argb: "CBD5E1" } },
      right: { style: "thin", color: { argb: "CBD5E1" } },
    };
    worksheet.getCell(`${col}5`).border = {
      bottom: { style: "thin", color: { argb: "CBD5E1" } },
      left: { style: "thin", color: { argb: "CBD5E1" } },
      right: { style: "thin", color: { argb: "CBD5E1" } },
    };
  }
}

function styleBannerAndColumns(
  worksheet: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  columns: { header: string; width: number; align?: "left" | "center" | "right" }[]
) {
  worksheet.views = [{ state: "frozen", ySplit: 7 }];

  // Row 1: Title Banner
  worksheet.mergeCells("A1:H1");
  const titleCell = worksheet.getCell("A1");
  titleCell.value = title;
  titleCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FFFFFF" } };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BRAND_BLUE } };
  titleCell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(1).height = 34;

  // Row 2: Metadata / Filter Subtitle
  worksheet.mergeCells("A2:H2");
  const subCell = worksheet.getCell("A2");
  subCell.value = subtitle;
  subCell.font = { name: "Calibri", size: 10, italic: true, color: { argb: SUBHEADER_TEXT } };
  subCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: SUBHEADER_BG } };
  subCell.alignment = { horizontal: "left", vertical: "middle", indent: 1 };
  worksheet.getRow(2).height = 22;

  worksheet.getRow(3).height = 8;
  worksheet.getRow(4).height = 18;
  worksheet.getRow(5).height = 26;
  worksheet.getRow(6).height = 10;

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

  worksheet.autoFilter = { from: "A7", to: "H7" };
}

export async function exportAccessRecordsToExcel(
  records: AccessRecordItem[],
  metrics: AccessMetrics,
  filters: { tab: string; search: string }
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SmartPark Admin";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("Access Records", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true },
  });

  const generatedAt = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  styleBannerAndColumns(
    worksheet,
    "SMARTPARK — ACCESS & RECORDS REPORT",
    `Generated: ${generatedAt}   |   Tab: ${filters.tab}   |   Search: ${filters.search.trim() || "None"}`,
    [
      { header: "#", width: 7, align: "center" },
      { header: "Plate No.", width: 16, align: "left" },
      { header: "Vehicle", width: 28, align: "left" },
      { header: "Owner", width: 24, align: "left" },
      { header: "Date & Time", width: 24, align: "left" },
      { header: "Guard", width: 22, align: "left" },
      { header: "Type", width: 15, align: "center" },
      { header: "Status", width: 20, align: "center" },
    ]
  );

  styleSummaryCard(worksheet, "A:B", "A4", "A5", "TODAY'S ENTRY LOGS", metrics.todayEntries, BRAND_BLUE);
  styleSummaryCard(worksheet, "C:D", "C4", "C5", "TODAY'S EXIT LOGS", metrics.todayExits, "D97706");
  styleSummaryCard(worksheet, "E:F", "E4", "E5", "CURRENTLY INSIDE", metrics.currentlyInside, "059669");
  styleSummaryCard(worksheet, "G:H", "G4", "G5", "EXPORTED RECORDS", records.length, HEADER_DARK);

  if (records.length === 0) {
    worksheet.mergeCells("A8:H8");
    const emptyCell = worksheet.getCell("A8");
    emptyCell.value = "No access records matched the selected filters.";
    emptyCell.font = { name: "Calibri", size: 10.5, italic: true, color: { argb: "64748B" } };
    emptyCell.alignment = { horizontal: "center", vertical: "middle" };
    worksheet.getRow(8).height = 28;
  } else {
    records.forEach((item, index) => {
      const rowNum = 8 + index;
      const row = worksheet.getRow(rowNum);
      row.height = 22;
      const isEven = index % 2 === 1;
      const baseBg = isEven ? ZEBRA_BG : "FFFFFF";

      row.values = [
        index + 1,
        item.plateNo,
        item.vehicleDesc,
        item.owner,
        item.dateTime,
        item.guard,
        item.type,
        item.status,
      ];

      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.font = {
          name: "Calibri",
          size: 10,
          bold: colNumber === 2,
          color: { argb: "1E293B" },
        };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: baseBg } };
        cell.border = thinBorder;
        cell.alignment = {
          horizontal: colNumber === 1 || colNumber === 7 || colNumber === 8 ? "center" : "left",
          vertical: "middle",
        };
      });

      // Vehicle Type pill styling
      const typeCell = row.getCell(7);
      const isMotor = item.type.toLowerCase().includes("motor");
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

      // Status pill styling
      const statusCell = row.getCell(8);
      const isParked = item.status === "Currently Parked";
      statusCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isParked ? "D1FAE5" : "F1F5F9" },
      };
      statusCell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: isParked ? "065F46" : "475569" },
      };
    });
  }

  const footerRowNum = 8 + Math.max(records.length, 1) + 1;
  worksheet.mergeCells(`A${footerRowNum}:H${footerRowNum}`);
  const footerCell = worksheet.getCell(`A${footerRowNum}`);
  footerCell.value = `SmartPark Campus Parking System  •  Total Records Exported: ${records.length}`;
  footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "64748B" } };
  footerCell.alignment = { horizontal: "right", vertical: "middle" };

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer as ArrayBuffer, `SmartPark_Access_Records_${getTimestampSlug()}.xlsx`);
}

export async function exportAccessHistoryToExcel(
  history: AccessHistoryItem[],
  filters: { dateRange: string; action: string; source: string; search: string }
) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "SmartPark Admin";
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet("Access History", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true },
  });

  const generatedAt = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  styleBannerAndColumns(
    worksheet,
    "SMARTPARK — ACCESS HISTORY LOGS",
    `Generated: ${generatedAt}   |   Date: ${filters.dateRange}   |   Action: ${filters.action}   |   Source: ${filters.source}   |   Search: ${filters.search.trim() || "None"}`,
    [
      { header: "#", width: 7, align: "center" },
      { header: "Plate No.", width: 16, align: "left" },
      { header: "Vehicle", width: 28, align: "left" },
      { header: "Owner or Driver", width: 24, align: "left" },
      { header: "Action", width: 14, align: "center" },
      { header: "Date & Time", width: 24, align: "left" },
      { header: "Guard", width: 22, align: "left" },
      { header: "Registration Source", width: 22, align: "center" },
    ]
  );

  const entryCount = history.filter((h) => h.action === "Entry").length;
  const exitCount = history.filter((h) => h.action === "Exit").length;
  const uniquePlates = new Set(history.map((h) => h.plateNo)).size;

  styleSummaryCard(worksheet, "A:B", "A4", "A5", "TOTAL LOGS EXPORTED", history.length, HEADER_DARK);
  styleSummaryCard(worksheet, "C:D", "C4", "C5", "ENTRY LOGS", entryCount, "059669");
  styleSummaryCard(worksheet, "E:F", "E4", "E5", "EXIT LOGS", exitCount, "D97706");
  styleSummaryCard(worksheet, "G:H", "G4", "G5", "UNIQUE VEHICLES", uniquePlates, BRAND_BLUE);

  if (history.length === 0) {
    worksheet.mergeCells("A8:H8");
    const emptyCell = worksheet.getCell("A8");
    emptyCell.value = "No access history logs matched the selected filters.";
    emptyCell.font = { name: "Calibri", size: 10.5, italic: true, color: { argb: "64748B" } };
    emptyCell.alignment = { horizontal: "center", vertical: "middle" };
    worksheet.getRow(8).height = 28;
  } else {
    history.forEach((item, index) => {
      const rowNum = 8 + index;
      const row = worksheet.getRow(rowNum);
      row.height = 22;
      const isEven = index % 2 === 1;
      const baseBg = isEven ? ZEBRA_BG : "FFFFFF";

      row.values = [
        index + 1,
        item.plateNo,
        item.vehicleDesc,
        item.owner,
        item.action,
        item.dateTime,
        item.guard,
        item.source,
      ];

      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        cell.font = {
          name: "Calibri",
          size: 10,
          bold: colNumber === 2,
          color: { argb: "1E293B" },
        };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: baseBg } };
        cell.border = thinBorder;
        cell.alignment = {
          horizontal: colNumber === 1 || colNumber === 5 || colNumber === 8 ? "center" : "left",
          vertical: "middle",
        };
      });

      // Action pill styling
      const actionCell = row.getCell(5);
      const isEntry = item.action === "Entry";
      actionCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isEntry ? "D1FAE5" : "FEF3C7" },
      };
      actionCell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: isEntry ? "065F46" : "B45309" },
      };

      // Source pill styling
      const sourceCell = row.getCell(8);
      const isUserReg = item.source === "User registration";
      sourceCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isUserReg ? "DBEAFE" : "F3E8FF" },
      };
      sourceCell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: isUserReg ? "1D4ED8" : "6B21A8" },
      };
    });
  }

  const footerRowNum = 8 + Math.max(history.length, 1) + 1;
  worksheet.mergeCells(`A${footerRowNum}:H${footerRowNum}`);
  const footerCell = worksheet.getCell(`A${footerRowNum}`);
  footerCell.value = `SmartPark Campus Parking System  •  Total Logs Exported: ${history.length}`;
  footerCell.font = { name: "Calibri", size: 9, italic: true, color: { argb: "64748B" } };
  footerCell.alignment = { horizontal: "right", vertical: "middle" };

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer as ArrayBuffer, `SmartPark_Access_History_${getTimestampSlug()}.xlsx`);
}
