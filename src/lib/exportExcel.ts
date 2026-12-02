import ExcelJS from "exceljs";
import {
  MN,
  getIndonesianDayName,
  type DeliveryMode,
  type ProgramCategory,
} from "@/types/schedule";

export interface ExcelExportSessionItem {
  sortDate: string; // YYYY-MM-DD or YYYY-MM-99
  sortTime: string;
  monthKey: string;
  day: number | null;
  time: string;
  programName: string;
  trainer: string;
  category: ProgramCategory;
  deliveryMode: DeliveryMode;
  location: string;
}

const CATEGORY_ORDER: Record<ProgramCategory, number> = {
  mandatory_online: 0,
  assessment: 1,
  improvement: 2,
  "": 3,
};

const CATEGORY_FILL: Record<ProgramCategory, string> = {
  mandatory_online: "FFC9DAF8", // Soft Blue
  assessment: "FFF4CCCC",       // Soft Pink
  improvement: "FFB6D7A8",      // Soft Green
  "": "FFFFFFFF",               // White
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FF000000" } },
  left: { style: "thin", color: { argb: "FF000000" } },
  bottom: { style: "thin", color: { argb: "FF000000" } },
  right: { style: "thin", color: { argb: "FF000000" } },
};

function formatFullIndonesianDate(monthKey: string, day: number | null): string {
  if (!day) return "Belum dijadwalkan";
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    return `${day} ${monthKey}`;
  }
  const dayName = getIndonesianDayName(monthKey, day);
  const fullMonth = MN[m - 1] ?? "";
  return dayName ? `${dayName}, ${day} ${fullMonth} ${y}` : `${day} ${fullMonth} ${y}`;
}

function formatWaktuWib(rawTime: string): string {
  const cleaned = rawTime.trim();
  if (!cleaned || cleaned === "-") return "-";
  const normalized = cleaned.replace(/[–—]/g, " - ");
  if (/wib$/i.test(normalized)) return normalized;
  return `${normalized} WIB`;
}

function resolveLocationDisplay(location: string, mode: DeliveryMode): string {
  const trimmed = location.trim();
  if (trimmed) return trimmed;
  if (mode === "online") return "Online via Zoom Meeting";
  return "TBA";
}

export async function downloadStyledScheduleExcel(params: {
  title: string;
  filename: string;
  items: ExcelExportSessionItem[];
}): Promise<number> {
  const { title, filename, items } = params;

  // Sort by Category group -> Date ASC -> Time ASC -> Program Name ASC
  const sorted = [...items].sort((a, b) => {
    const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (catDiff !== 0) return catDiff;
    const dateDiff = a.sortDate.localeCompare(b.sortDate);
    if (dateDiff !== 0) return dateDiff;
    const timeDiff = a.sortTime.localeCompare(b.sortTime);
    if (timeDiff !== 0) return timeDiff;
    return a.programName.localeCompare(b.programName, "id");
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "HR Training & Assessment - Phintraco Group";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Jadwal Training", {
    pageSetup: {
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      paperSize: 9, // A4
    },
  });

  sheet.columns = [
    { key: "name", width: 34 },
    { key: "trainer", width: 24 },
    { key: "date", width: 28 },
    { key: "time", width: 20 },
    { key: "location", width: 28 },
  ];

  // Row 1: Title
  const titleRow = sheet.addRow([title]);
  titleRow.height = 24;
  const titleCell = titleRow.getCell(1);
  titleCell.font = { name: "Arial", size: 11, bold: true, color: { argb: "FF000000" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  sheet.mergeCells("A1:E1");

  // Row 2: Yellow Table Header
  const headerRow = sheet.addRow([
    "Nama Training",
    "Trainer",
    "Tanggal",
    "Waktu",
    "Lokasi",
  ]);
  headerRow.height = 22;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFFFF00" },
    };
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FF000000" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = THIN_BORDER;
  });

  // Row 3+: Data rows
  const dataStartRow = 3;
  const preparedRows = sorted.map((item) => ({
    name: item.programName,
    trainer: item.trainer || "-",
    dateText: formatFullIndonesianDate(item.monthKey, item.day),
    timeText: formatWaktuWib(item.time),
    locationText: resolveLocationDisplay(item.location, item.deliveryMode),
    category: item.category,
  }));

  preparedRows.forEach((r) => {
    const row = sheet.addRow([
      r.name,
      r.trainer,
      r.dateText,
      r.timeText,
      r.locationText,
    ]);
    row.height = 20;

    const fillArgb = CATEGORY_FILL[r.category];

    // Columns A..D get category fill; Column E (Lokasi) stays clean white
    for (let col = 1; col <= 5; col++) {
      const cell = row.getCell(col);
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: col === 5 ? "FFFFFFFF" : fillArgb },
      };
      cell.font = {
        name: "Arial",
        size: 10,
        color: { argb: "FF000000" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: "center",
        wrapText: true,
      };
      cell.border = THIN_BORDER;
    }
  });

  // Merge consecutive identical Tanggal (Col C) within same category
  let dateRunStart = 0;
  for (let i = 1; i <= preparedRows.length; i++) {
    const prev = preparedRows[i - 1];
    const curr = preparedRows[i];
    const sameRun =
      curr &&
      curr.dateText === prev.dateText &&
      curr.category === prev.category;
    if (!sameRun) {
      if (i - 1 > dateRunStart) {
        sheet.mergeCells(
          dataStartRow + dateRunStart,
          3,
          dataStartRow + i - 1,
          3
        );
      }
      dateRunStart = i;
    }
  }

  // Merge consecutive identical Lokasi (Col E)
  let locRunStart = 0;
  for (let i = 1; i <= preparedRows.length; i++) {
    const prev = preparedRows[i - 1];
    const curr = preparedRows[i];
    const sameRun = curr && curr.locationText === prev.locationText;
    if (!sameRun) {
      if (i - 1 > locRunStart) {
        sheet.mergeCells(
          dataStartRow + locRunStart,
          5,
          dataStartRow + i - 1,
          5
        );
      }
      locRunStart = i;
    }
  }

  // Blank spacer row + Legend ("Keterangan Warna")
  sheet.addRow([]);
  const legendTitleRow = sheet.addRow(["Keterangan Warna"]);
  legendTitleRow.height = 20;
  legendTitleRow.getCell(1).font = {
    name: "Arial",
    size: 10,
    bold: true,
    color: { argb: "FF000000" },
  };

  const legendCategories: Exclude<ProgramCategory, "">[] = [
    "mandatory_online",
    "assessment",
    "improvement",
  ];

  for (const cat of legendCategories) {
    const lRow = sheet.addRow(["", ""]);
    lRow.height = 19;
    const swatch = lRow.getCell(1);
    swatch.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: CATEGORY_FILL[cat] },
    };
    swatch.border = THIN_BORDER;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".xlsx") ? filename : `${filename}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return sorted.length;
}
