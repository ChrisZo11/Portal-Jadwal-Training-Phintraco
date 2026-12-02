import { getPublicSupabaseClient } from "@/lib/supabase";
import {
  DEFAULT_SITE_SETTINGS,
  type DeliveryMode,
  type ProgramCategory,
  type SchedulePayload,
  type SiteSettings,
  type TrainingMonth,
  type TrainingProgram,
  type TrainingSession,
} from "@/types/schedule";

interface MonthRow {
  id: string;
  month_key: string;
  label: string;
  short_label: string;
  title: string;
  flyer_url: string | null;
  flyer_storage_path: string | null;
  created_at?: string;
  updated_at?: string;
}

interface ProgramRow {
  id: string;
  month_id: string;
  name: string;
  trainer: string | null;
  category: string | null;
  delivery_mode: string | null;
  location: string | null;
  first_date: number | null;
  created_at?: string;
  updated_at?: string;
}

interface SessionRow {
  id: string;
  program_id: string;
  day: number;
  times: string[] | null;
  created_at?: string;
  updated_at?: string;
}

interface SettingsRow {
  id: number;
  register_url: string | null;
  note: string | null;
  contacts: string | null;
  emails: string | null;
  site_url: string | null;
  updated_at?: string;
}

function normalizeDeliveryMode(mode: string | null | undefined): DeliveryMode {
  if (mode === "offline" || mode === "online" || mode === "hybrid") {
    return mode;
  }
  return "";
}

function normalizeProgramCategory(cat: string | null | undefined): ProgramCategory {
  if (cat === "mandatory_online" || cat === "assessment" || cat === "improvement") {
    return cat;
  }
  return "";
}

/**
 * Fetches all training months, programs, sessions, and site settings from Supabase
 * using the public client, and assembles the nested SchedulePayload.
 */
export async function getScheduleData(): Promise<SchedulePayload> {
  const supabase = getPublicSupabaseClient();

  const [monthsRes, programsRes, sessionsRes, settingsRes] = await Promise.all([
    supabase
      .from("training_months")
      .select(
        "id, month_key, label, short_label, title, flyer_url, flyer_storage_path, created_at, updated_at"
      )
      .order("month_key", { ascending: false }),
    supabase
      .from("training_programs")
      .select(
        "id, month_id, name, trainer, category, delivery_mode, location, first_date, created_at, updated_at"
      )
      .order("first_date", { ascending: true })
      .order("name", { ascending: true }),
    supabase
      .from("training_sessions")
      .select("id, program_id, day, times, created_at, updated_at")
      .order("day", { ascending: true }),
    supabase
      .from("site_settings")
      .select("id, register_url, note, contacts, emails, site_url, updated_at")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (monthsRes.error) {
    throw new Error(`Gagal memuat data bulan: ${monthsRes.error.message}`);
  }
  if (programsRes.error) {
    throw new Error(`Gagal memuat data program: ${programsRes.error.message}`);
  }
  if (sessionsRes.error) {
    throw new Error(`Gagal memuat data sesi: ${sessionsRes.error.message}`);
  }
  if (settingsRes.error) {
    throw new Error(
      `Gagal memuat pengaturan situs: ${settingsRes.error.message}`
    );
  }

  const sessionsByProgram = new Map<string, TrainingSession[]>();
  for (const row of (sessionsRes.data ?? []) as SessionRow[]) {
    const session: TrainingSession = {
      id: row.id,
      program_id: row.program_id,
      day: Number(row.day),
      times: Array.isArray(row.times) ? row.times : [],
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
    const existing = sessionsByProgram.get(row.program_id);
    if (existing) {
      existing.push(session);
    } else {
      sessionsByProgram.set(row.program_id, [session]);
    }
  }

  const programsByMonth = new Map<string, TrainingProgram[]>();
  for (const row of (programsRes.data ?? []) as ProgramRow[]) {
    const sessions = sessionsByProgram.get(row.id) ?? [];
    const program: TrainingProgram = {
      id: row.id,
      month_id: row.month_id,
      name: row.name,
      trainer: row.trainer ?? "",
      category: normalizeProgramCategory(row.category),
      delivery_mode: normalizeDeliveryMode(row.delivery_mode),
      location: row.location ?? "",
      first_date: typeof row.first_date === "number" ? row.first_date : 99,
      sessions,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
    const existing = programsByMonth.get(row.month_id);
    if (existing) {
      existing.push(program);
    } else {
      programsByMonth.set(row.month_id, [program]);
    }
  }

  const months: TrainingMonth[] = ((monthsRes.data ?? []) as MonthRow[]).map(
    (row) => ({
      id: row.id,
      month_key: row.month_key,
      label: row.label,
      short_label: row.short_label,
      title: row.title,
      flyer_url: row.flyer_url ?? "",
      flyer_storage_path: row.flyer_storage_path ?? "",
      programs: programsByMonth.get(row.id) ?? [],
      created_at: row.created_at,
      updated_at: row.updated_at,
    })
  );

  const settingsRow = settingsRes.data as SettingsRow | null;
  const settings: SiteSettings = settingsRow
    ? {
        register_url: settingsRow.register_url ?? "",
        note: settingsRow.note ?? "",
        contacts: settingsRow.contacts ?? "",
        emails: settingsRow.emails ?? "",
        site_url: settingsRow.site_url ?? "",
        updated_at: settingsRow.updated_at,
      }
    : { ...DEFAULT_SITE_SETTINGS };

  return { months, settings };
}
