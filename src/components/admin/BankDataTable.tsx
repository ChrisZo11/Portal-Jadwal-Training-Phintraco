"use client";

import { useMemo, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  Search,
  X,
  MapPin,
  Calendar,
} from "lucide-react";
import {
  DELIVERY_MODE_LABELS,
  PROGRAM_CATEGORY_LABELS,
  getIndonesianDayName,
  type DeliveryMode,
  type ProgramCategory,
  type TrainingMonth,
  type TrainingProgram,
  type TrainingSession,
} from "@/types/schedule";
import {
  downloadStyledScheduleExcel,
  type ExcelExportSessionItem,
} from "@/lib/exportExcel";

interface BankDataTableProps {
  months: TrainingMonth[];
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

type RangeFilterValue =
  | "all"
  | "this_month"
  | "3m"
  | "6m"
  | "ytd"
  | "1y"
  | "custom"
  | `month:${string}`;

interface FlatRow {
  key: string;
  monthLabel: string;
  monthShort: string;
  monthKey: string;
  sessions: TrainingSession[];
  programName: string;
  trainer: string;
  category: ProgramCategory;
  categoryLabel: string;
  deliveryMode: DeliveryMode;
  modeLabel: string;
  location: string;
  scheduleSummary: string;
}

const CATEGORY_PILL_CLASSES: Record<Exclude<ProgramCategory, "">, string> = {
  mandatory_online:
    "border-blue-400/50 bg-[#c9daf8] text-[#0f2b66]",
  assessment:
    "border-rose-400/50 bg-[#f4cccc] text-[#7a1c1c]",
  improvement:
    "border-emerald-500/50 bg-[#b6d7a8] text-[#1d4d18]",
};

interface CsvSessionRow {
  sortDate: string; // YYYY-MM-DD (or YYYY-MM-99 for unscheduled)
  sortTime: string;
  dateLabel: string;
  dayName: string;
  time: string;
  programName: string;
  trainer: string;
  modeLabel: string;
  location: string;
  monthLabel: string;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getDateWindow(
  filter: RangeFilterValue,
  customStart: string,
  customEnd: string
): { start: string | null; end: string | null; label: string | null } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth(); // 0-based

  switch (filter) {
    case "this_month": {
      const start = toIsoDate(new Date(y, m, 1));
      const end = toIsoDate(new Date(y, m + 1, 0));
      return { start, end, label: `${start} s/d ${end}` };
    }
    case "3m": {
      const start = toIsoDate(new Date(y, m - 2, 1));
      const end = toIsoDate(new Date(y, m + 1, 0));
      return { start, end, label: `${start} s/d ${end}` };
    }
    case "6m": {
      const start = toIsoDate(new Date(y, m - 5, 1));
      const end = toIsoDate(new Date(y, m + 1, 0));
      return { start, end, label: `${start} s/d ${end}` };
    }
    case "ytd": {
      const start = `${y}-01-01`;
      const end = toIsoDate(new Date(y, m + 1, 0));
      return { start, end, label: `${start} s/d ${end}` };
    }
    case "1y": {
      const start = toIsoDate(new Date(y - 1, m + 1, 1));
      const end = toIsoDate(new Date(y, m + 1, 0));
      return { start, end, label: `${start} s/d ${end}` };
    }
    case "custom": {
      const start = customStart.trim() || null;
      const end = customEnd.trim() || null;
      if (!start && !end) return { start: null, end: null, label: null };
      return {
        start,
        end,
        label: `${start || "Awal"} s/d ${end || "Akhir"}`,
      };
    }
    default:
      return { start: null, end: null, label: null };
  }
}

function formatSessionsSummary(
  sessionsInput: TrainingSession[],
  shortMonth: string
): string {
  const sessions = [...sessionsInput].sort((a, b) => a.day - b.day);
  if (sessions.length === 0) return "Belum dijadwalkan";

  const firstTimesKey = (sessions[0].times || []).join(" | ");
  const allSameTimes = sessions.every(
    (s) => (s.times || []).join(" | ") === firstTimesKey
  );

  if (allSameTimes) {
    const daysPart = sessions.map((s) => `${s.day} ${shortMonth}`).join(", ");
    const timesPart = (sessions[0].times || []).join(", ");
    return timesPart ? `${daysPart} · ${timesPart}` : daysPart;
  }

  return sessions
    .map((s) => {
      const timesPart = (s.times || []).join(", ");
      return timesPart
        ? `${s.day} ${shortMonth} (${timesPart})`
        : `${s.day} ${shortMonth}`;
    })
    .join("; ");
}

function escapeCsvCell(value: string): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export default function BankDataTable({
  months,
  onNotify,
}: BankDataTableProps) {
  const [query, setQuery] = useState("");
  const [rangeFilter, setRangeFilter] = useState<RangeFilterValue>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [exportingExcel, setExportingExcel] = useState(false);

  const sortedMonths = useMemo(
    () => [...months].sort((a, b) => b.month_key.localeCompare(a.month_key)),
    [months]
  );

  const totalProgramsCount = useMemo(
    () =>
      sortedMonths.reduce(
        (sum, m) => sum + (Array.isArray(m.programs) ? m.programs.length : 0),
        0
      ),
    [sortedMonths]
  );

  const dateWindow = useMemo(
    () => getDateWindow(rangeFilter, customStart, customEnd),
    [rangeFilter, customStart, customEnd]
  );

  const filteredRows = useMemo<FlatRow[]>(() => {
    const q = query.trim().toLowerCase();
    const isSpecificMonth = rangeFilter.startsWith("month:");
    const targetMonthKey = isSpecificMonth
      ? rangeFilter.slice("month:".length)
      : null;
    const hasDateWindow = Boolean(dateWindow.start || dateWindow.end);

    const rows: FlatRow[] = [];

    for (const m of sortedMonths) {
      if (targetMonthKey && m.month_key !== targetMonthKey) {
        continue;
      }

      const sortedPrograms: TrainingProgram[] = [...(m.programs || [])].sort(
        (a, b) => {
          const diff = (a.first_date ?? 99) - (b.first_date ?? 99);
          return diff !== 0 ? diff : a.name.localeCompare(b.name);
        }
      );

      for (let i = 0; i < sortedPrograms.length; i++) {
        const p = sortedPrograms[i];
        const rawSessions = [...(p.sessions || [])].sort(
          (a, b) => a.day - b.day
        );

        let matchingSessions = rawSessions;
        if (hasDateWindow) {
          matchingSessions = rawSessions.filter((s) => {
            const iso = `${m.month_key}-${String(s.day).padStart(2, "0")}`;
            if (dateWindow.start && iso < dateWindow.start) return false;
            if (dateWindow.end && iso > dateWindow.end) return false;
            return true;
          });
          // Exclude programs with zero sessions inside the requested date window
          if (matchingSessions.length === 0) {
            continue;
          }
        }

        const category: ProgramCategory = p.category || "";
        const categoryLabel = category ? PROGRAM_CATEGORY_LABELS[category] : "";
        const deliveryMode: DeliveryMode = p.delivery_mode || "";
        const modeLabel = deliveryMode
          ? DELIVERY_MODE_LABELS[deliveryMode]
          : "";
        const location = p.location || "";
        const scheduleSummary = formatSessionsSummary(
          matchingSessions,
          m.short_label
        );
        const searchText = [
          m.label,
          m.short_label,
          m.month_key,
          m.title,
          p.name,
          p.trainer,
          categoryLabel,
          modeLabel,
          location,
          scheduleSummary,
        ]
          .join(" ")
          .toLowerCase();

        if (q && !searchText.includes(q)) {
          continue;
        }

        rows.push({
          key: `${m.id || m.month_key}-${p.id || i}`,
          monthLabel: m.label,
          monthShort: m.short_label,
          monthKey: m.month_key,
          sessions: matchingSessions,
          programName: p.name,
          trainer: p.trainer || "—",
          category,
          categoryLabel,
          deliveryMode,
          modeLabel,
          location,
          scheduleSummary,
        });
      }
    }

    return rows;
  }, [sortedMonths, rangeFilter, dateWindow, query]);

  function getExportBasename(): string {
    if (rangeFilter.startsWith("month:")) {
      return `jadwal-training-${rangeFilter.slice("month:".length)}`;
    }
    if (rangeFilter === "custom" && (customStart || customEnd)) {
      return `jadwal-training-${customStart || "awal"}_sd_${customEnd || "akhir"}`;
    }
    if (rangeFilter !== "all") {
      return `jadwal-training-${rangeFilter}`;
    }
    return "bank-data-training-phintraco";
  }

  function getExcelReportTitle(): string {
    if (rangeFilter.startsWith("month:")) {
      const targetKey = rangeFilter.slice("month:".length);
      const found = sortedMonths.find((m) => m.month_key === targetKey);
      return found
        ? `Jadwal Training Bulan ${found.label}`
        : `Jadwal Training ${targetKey}`;
    }
    if (dateWindow.label) {
      return `Jadwal Training (${dateWindow.label})`;
    }
    if (sortedMonths.length === 1) {
      return `Jadwal Training Bulan ${sortedMonths[0].label}`;
    }
    return "Jadwal Training Phintraco Group";
  }

  async function handleDownloadExcel() {
    if (filteredRows.length === 0) return;
    setExportingExcel(true);
    try {
      const items: ExcelExportSessionItem[] = [];

      for (const row of filteredRows) {
        const sessions = [...row.sessions].sort((a, b) => a.day - b.day);
        if (sessions.length === 0) {
          items.push({
            sortDate: `${row.monthKey}-99`,
            sortTime: "99.99",
            monthKey: row.monthKey,
            day: null,
            time: "-",
            programName: row.programName,
            trainer: row.trainer,
            category: row.category,
            deliveryMode: row.deliveryMode,
            location: row.location,
          });
          continue;
        }

        for (const s of sessions) {
          const dd = String(s.day).padStart(2, "0");
          const sortDate = `${row.monthKey}-${dd}`;
          const times = (s.times || []).map((t) => t.trim()).filter(Boolean);
          if (times.length === 0) {
            items.push({
              sortDate,
              sortTime: "99.99",
              monthKey: row.monthKey,
              day: s.day,
              time: "-",
              programName: row.programName,
              trainer: row.trainer,
              category: row.category,
              deliveryMode: row.deliveryMode,
              location: row.location,
            });
          } else {
            for (const t of times) {
              items.push({
                sortDate,
                sortTime: t,
                monthKey: row.monthKey,
                day: s.day,
                time: t,
                programName: row.programName,
                trainer: row.trainer,
                category: row.category,
                deliveryMode: row.deliveryMode,
                location: row.location,
              });
            }
          }
        }
      }

      const count = await downloadStyledScheduleExcel({
        title: getExcelReportTitle(),
        filename: `${getExportBasename()}.xlsx`,
        items,
      });

      onNotify(
        "success",
        `File Excel (.xlsx) berformat warna berhasil diunduh (${count} baris sesi).`
      );
    } catch {
      onNotify("error", "Gagal membuat file Excel. Silakan coba lagi.");
    } finally {
      setExportingExcel(false);
    }
  }

  function handleDownloadCsv() {
    const expanded: CsvSessionRow[] = [];

    for (const row of filteredRows) {
      const yearPart = row.monthKey.split("-")[0] || "";
      const sessions = [...row.sessions].sort((a, b) => a.day - b.day);

      if (sessions.length === 0) {
        expanded.push({
          sortDate: `${row.monthKey}-99`,
          sortTime: "99.99",
          dateLabel: "Belum dijadwalkan",
          dayName: "-",
          time: "-",
          programName: row.programName,
          trainer: row.trainer,
          modeLabel: row.modeLabel || "-",
          location: row.location || "-",
          monthLabel: row.monthLabel,
        });
        continue;
      }

      for (const s of sessions) {
        const dd = String(s.day).padStart(2, "0");
        const sortDate = `${row.monthKey}-${dd}`;
        const dateLabel = `${s.day} ${row.monthShort} ${yearPart}`.trim();
        const dayName = getIndonesianDayName(row.monthKey, s.day) ?? "-";
        const times = (s.times || []).map((t) => t.trim()).filter(Boolean);

        if (times.length === 0) {
          expanded.push({
            sortDate,
            sortTime: "99.99",
            dateLabel,
            dayName,
            time: "-",
            programName: row.programName,
            trainer: row.trainer,
            modeLabel: row.modeLabel || "-",
            location: row.location || "-",
            monthLabel: row.monthLabel,
          });
        } else {
          for (const t of times) {
            expanded.push({
              sortDate,
              sortTime: t,
              dateLabel,
              dayName,
              time: t,
              programName: row.programName,
              trainer: row.trainer,
              modeLabel: row.modeLabel || "-",
              location: row.location || "-",
              monthLabel: row.monthLabel,
            });
          }
        }
      }
    }

    expanded.sort((a, b) => {
      const d = a.sortDate.localeCompare(b.sortDate);
      if (d !== 0) return d;
      const t = a.sortTime.localeCompare(b.sortTime);
      if (t !== 0) return t;
      return a.programName.localeCompare(b.programName, "id");
    });

    const header = [
      "Tanggal",
      "Hari",
      "Jam",
      "Program",
      "Trainer",
      "Mode",
      "Lokasi",
      "Bulan",
    ];
    const lines: string[] = [header.map(escapeCsvCell).join(",")];

    let prevDate: string | null = null;
    for (const item of expanded) {
      if (prevDate !== null && prevDate !== item.sortDate) {
        lines.push("");
      }
      prevDate = item.sortDate;

      lines.push(
        [
          item.dateLabel,
          item.dayName,
          item.time,
          item.programName,
          item.trainer,
          item.modeLabel,
          item.location,
          item.monthLabel,
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${getExportBasename()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onNotify(
      "success",
      `CSV berhasil diunduh (${expanded.length} baris sesi, diurutkan per hari dengan pemisah antar tanggal).`
    );
  }

  const hasActiveFilter =
    query.trim() !== "" ||
    rangeFilter !== "all" ||
    customStart !== "" ||
    customEnd !== "";

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-ink">
            Bank Data Semua Training
          </h2>
          <p className="mt-0.5 text-sm text-muted">
            Filter berdasarkan rentang waktu, bulan, atau pencarian. File CSV
            otomatis diurutkan per hari dan jam dengan jarak pemisah antar
            tanggal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadExcel}
            disabled={filteredRows.length === 0 || exportingExcel}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#123173] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1d5bd6] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exportingExcel ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Unduh Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={filteredRows.length === 0}
            className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-elevated px-3.5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-blue/60 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4 text-muted" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Range + Search bar */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative shrink-0 sm:w-60">
            <Calendar
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <select
              aria-label="Filter berdasarkan rentang waktu atau bulan"
              value={rangeFilter}
              onChange={(e) =>
                setRangeFilter(e.target.value as RangeFilterValue)
              }
              className="w-full cursor-pointer rounded-xl border border-line bg-bg py-2.5 pr-3 pl-9 text-sm font-medium text-ink"
            >
              <optgroup label="Rentang Waktu">
                <option value="all">Semua Waktu</option>
                <option value="this_month">Bulan Ini</option>
                <option value="3m">3 Bulan Terakhir</option>
                <option value="6m">6 Bulan Terakhir</option>
                <option value="ytd">YTD (Year to Date)</option>
                <option value="1y">1 Tahun Terakhir (1Y)</option>
                <option value="custom">Custom Tanggal...</option>
              </optgroup>
              {sortedMonths.length > 0 && (
                <optgroup label="Per Bulan Tersimpan">
                  {sortedMonths.map((m) => (
                    <option key={m.month_key} value={`month:${m.month_key}`}>
                      {m.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama program, trainer, mode, atau lokasi..."
              aria-label="Cari di bank data training"
              className="w-full rounded-xl border border-line bg-bg py-2.5 pr-9 pl-10 text-sm text-ink placeholder:text-muted/70"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <p className="shrink-0 text-xs font-medium text-muted tabular-nums">
            Menampilkan{" "}
            <span className="font-bold text-ink">{filteredRows.length}</span>{" "}
            dari{" "}
            <span className="font-bold text-ink">{totalProgramsCount}</span>{" "}
            program
          </p>
        </div>

        {/* Custom Date Range Pickers */}
        {rangeFilter === "custom" && (
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface-elevated/70 p-3">
            <div>
              <label
                htmlFor="bank-custom-start"
                className="mb-1 block text-xs font-semibold text-muted"
              >
                Dari Tanggal
              </label>
              <input
                id="bank-custom-start"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="bank-custom-end"
                className="mb-1 block text-xs font-semibold text-muted"
              >
                Sampai Tanggal
              </label>
              <input
                id="bank-custom-end"
                type="date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink tabular-nums"
              />
            </div>

            {(customStart || customEnd) && (
              <button
                type="button"
                onClick={() => {
                  setCustomStart("");
                  setCustomEnd("");
                }}
                className="cursor-pointer rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:text-ink"
              >
                Reset Tanggal
              </button>
            )}
          </div>
        )}

        {/* Active Date Window Indicator */}
        {dateWindow.label && rangeFilter !== "custom" && (
          <p className="text-xs text-muted tabular-nums">
            Rentang aktif:{" "}
            <span className="font-semibold text-ink">{dateWindow.label}</span>
          </p>
        )}
      </div>

      {/* Container-Query Responsive Table with Sticky Headers */}
      {filteredRows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-surface-elevated px-4 py-10 text-center">
          <p className="text-sm font-semibold text-ink">
            {totalProgramsCount === 0
              ? "Belum ada data program training."
              : "Tidak ada sesi training yang cocok pada rentang waktu atau pencarian ini."}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setRangeFilter("all");
                setCustomStart("");
                setCustomEnd("");
              }}
              className="mt-2 cursor-pointer text-xs font-semibold text-blue hover:underline"
            >
              Reset filter
            </button>
          )}
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="bank-table-caption"
          className="bank-table-wrapper rounded-xl border border-line"
        >
          <table className="bank-table text-left text-sm">
            <caption id="bank-table-caption" className="sr-only">
              Daftar arsip seluruh program training Phintraco Group
            </caption>
            <thead>
              <tr className="text-xs tracking-wide uppercase text-muted">
                <th scope="col" className="px-4 py-3 font-bold whitespace-nowrap">
                  Bulan
                </th>
                <th scope="col" className="min-w-[200px] px-4 py-3 font-bold">
                  Program
                </th>
                <th scope="col" className="px-4 py-3 font-bold whitespace-nowrap">
                  Mode / Lokasi
                </th>
                <th scope="col" className="min-w-[220px] px-4 py-3 font-bold">
                  Jadwal Tanggal &amp; Jam
                </th>
                <th scope="col" className="px-4 py-3 font-bold whitespace-nowrap">
                  Trainer
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredRows.map((row) => (
                <tr key={row.key} className="transition-colors">
                  <th
                    scope="row"
                    className="border-b border-line px-4 py-3 align-top text-navy whitespace-nowrap"
                  >
                    {row.monthLabel}
                  </th>
                  <td
                    data-label="Program"
                    className="border-b border-line px-4 py-3 align-top font-semibold text-ink"
                  >
                    <div>{row.programName}</div>
                    {row.category && (
                      <span
                        className={`mt-1 inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_PILL_CLASSES[row.category]}`}
                      >
                        {row.categoryLabel}
                      </span>
                    )}
                  </td>
                  <td
                    data-label="Mode / Lokasi"
                    className="border-b border-line px-4 py-3 align-top"
                  >
                    {row.modeLabel || row.location ? (
                      <div className="flex flex-col gap-1">
                        {row.modeLabel && (
                          <span className="inline-flex w-fit items-center rounded-md bg-chip px-2 py-0.5 text-xs font-bold text-chip-ink">
                            {row.modeLabel}
                          </span>
                        )}
                        {row.location && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <MapPin
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{row.location}</span>
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td
                    data-label="Jadwal"
                    className="border-b border-line px-4 py-3 align-top text-ink/90 tabular-nums"
                  >
                    {row.scheduleSummary}
                  </td>
                  <td
                    data-label="Trainer"
                    className="border-b border-line px-4 py-3 align-top text-muted whitespace-nowrap"
                  >
                    {row.trainer}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
