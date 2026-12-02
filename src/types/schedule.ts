/**
 * Shared TypeScript types and Indonesian date helpers for Portal Jadwal Training Phintraco.
 * Aligned with the relational schema in docs/DATABASE_ARCHITECTURE.md.
 */

/** Optional delivery mode for a training program. Empty string means unspecified/hidden. */
export type DeliveryMode = "" | "offline" | "online" | "hybrid";

/** Human-readable labels for non-empty delivery modes. */
export const DELIVERY_MODE_LABELS: Record<Exclude<DeliveryMode, "">, string> = {
  offline: "Offline",
  online: "Online",
  hybrid: "Hybrid",
};

/** Optional category for color-coded Excel export. Empty string means general/uncolored. */
export type ProgramCategory = "" | "mandatory_online" | "assessment" | "improvement";

/** Human-readable labels for non-empty program categories. */
export const PROGRAM_CATEGORY_LABELS: Record<Exclude<ProgramCategory, "">, string> = {
  mandatory_online: "Training Mandatory Online",
  assessment: "Training Hasil Assessment",
  improvement: "Training Improvement",
};

/** A single scheduled day (1..31) and its time slots for a training program. */
export interface TrainingSession {
  id?: string;
  program_id?: string;
  /** Day of month (1..31). */
  day: number;
  /** List of time strings for this day, e.g. ["10.00", "14.00"] or ["14.00–16.00"]. */
  times: string[];
  created_at?: string;
  updated_at?: string;
}

/** A training program offered in a specific month. */
export interface TrainingProgram {
  id?: string;
  month_id?: string;
  name: string;
  trainer: string;
  category: ProgramCategory;
  delivery_mode: DeliveryMode;
  location: string;
  /** Smallest day in `sessions` for fast sorting (defaults to 99 when no sessions). */
  first_date: number;
  sessions: TrainingSession[];
  created_at?: string;
  updated_at?: string;
}

/** A monthly training schedule containing a flyer and list of programs. */
export interface TrainingMonth {
  id: string;
  /** Format `YYYY-MM`, e.g. `2026-12`. */
  month_key: string;
  /** Indonesian full month + year label, e.g. `Desember 2026`. */
  label: string;
  /** Indonesian short month name, e.g. `Des`. */
  short_label: string;
  /** Main heading for the month, e.g. `Employee Assistance Program`. */
  title: string;
  flyer_url: string;
  flyer_storage_path: string;
  programs: TrainingProgram[];
  created_at?: string;
  updated_at?: string;
}

/** Singleton global site settings (`site_settings` row id = 1). */
export interface SiteSettings {
  register_url: string;
  note: string;
  contacts: string;
  emails: string;
  site_url: string;
  updated_at?: string;
}

/** Default fallback site settings matching seed data. */
export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  register_url: "https://bit.ly/formkonselingphintraco",
  note: "Training offline dapat diikuti oleh seluruh karyawan Phintraco Group.",
  contacts: "Anet (+62 821-5018-3470) · Ayesha (+62 813-4657-5855)",
  emails: "hr.assessment@phintraco.com, hr.learning@phintraco.com",
  site_url: "",
};

/** Public schedule payload returned by `GET /api/schedule`. */
export interface SchedulePayload {
  months: TrainingMonth[];
  settings: SiteSettings;
}

/** Input payload for a single session when upserting a month. */
export interface UpsertSessionInput {
  day: number;
  times: string[];
}

/** Input payload for a single program when upserting a month. */
export interface UpsertProgramInput {
  id?: string;
  name: string;
  trainer: string;
  category?: ProgramCategory;
  delivery_mode?: DeliveryMode;
  location?: string;
  sessions: UpsertSessionInput[];
}

/** Input payload for `POST /api/admin/months` to create or update a month and its programs. */
export interface UpsertMonthInput {
  /** Format `YYYY-MM`, e.g. `2026-12`. */
  month_key: string;
  title: string;
  flyer_url?: string;
  flyer_storage_path?: string;
  programs: UpsertProgramInput[];
}

/** Regex for validating `YYYY-MM` month keys (month `01..12`). */
export const MONTH_KEY_REGEX = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Full Indonesian day names (0 = Minggu, 6 = Sabtu). */
export const DAYS_ID = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
] as const;

/** Short Indonesian day names (0 = Min, 6 = Sab). */
export const SHORT_DAYS_ID = [
  "Min",
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
] as const;

/** Full Indonesian month names (0-indexed: 0 = Januari, 11 = Desember). */
export const MN: readonly string[] = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

/** Short Indonesian month names (0-indexed: 0 = Jan, 11 = Des). */
export const MS: readonly string[] = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

export interface FormattedMonthKey {
  month_key: string;
  label: string;
  short_label: string;
  year: number;
  /** 0-indexed month (0..11). */
  monthIndex: number;
}

/**
 * Parses a `YYYY-MM` month key into Indonesian full and short labels.
 * Throws an Error if `monthKey` does not match `YYYY-MM` with month `01..12`.
 */
export function formatMonthKey(monthKey: string): FormattedMonthKey {
  const match = MONTH_KEY_REGEX.exec(monthKey.trim());
  if (!match) {
    throw new Error(`Format month_key tidak valid: "${monthKey}" (harus YYYY-MM).`);
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const fullName = MN[monthIndex];
  const shortName = MS[monthIndex];

  return {
    month_key: `${match[1]}-${match[2]}`,
    label: `${fullName} ${year}`,
    short_label: shortName,
    year,
    monthIndex,
  };
}

/**
 * Returns the full Indonesian day name (e.g. "Senin") for a given `YYYY-MM` and day (1..31),
 * or `null` if the date does not exist in that calendar month.
 */
export function getIndonesianDayName(monthKey: string, day: number): string | null {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    return null;
  }
  const dt = new Date(Date.UTC(y, m - 1, day));
  if (Number.isNaN(dt.getTime()) || dt.getUTCDate() !== day) {
    return null;
  }
  return DAYS_ID[dt.getUTCDay()];
}
