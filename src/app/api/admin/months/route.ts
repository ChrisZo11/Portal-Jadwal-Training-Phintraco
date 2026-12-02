import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getScheduleData } from "@/lib/schedule";
import { FLYERS_BUCKET, getAdminSupabaseClient } from "@/lib/supabase";
import { formatFirstZodIssue, upsertMonthSchema } from "@/lib/validators";
import { formatMonthKey } from "@/types/schedule";

interface NormalizedSession {
  day: number;
  times: string[];
}

function normalizeSessions(
  sessions: { day: number; times: string[] }[]
): NormalizedSession[] {
  const byDay = new Map<number, string[]>();

  for (const session of sessions) {
    const existing = byDay.get(session.day) ?? [];
    for (const rawTime of session.times) {
      const trimmed = rawTime.trim();
      if (trimmed && !existing.includes(trimmed)) {
        existing.push(trimmed);
      }
    }
    byDay.set(session.day, existing);
  }

  return Array.from(byDay.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([day, times]) => ({ day, times }));
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json(
      { error: "Sesi admin tidak valid atau sudah berakhir." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format data JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = upsertMonthSchema.safeParse(body);
  if (!parsed.success) {
    const message = formatFirstZodIssue(parsed.error, "Data bulan tidak valid.");
    return NextResponse.json(
      { error: message, details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const formatted = formatMonthKey(input.month_key);

  try {
    const supabase = getAdminSupabaseClient();

    // Fetch existing month (if any) so we can clean up replaced flyers later.
    const { data: existingMonth, error: existingErr } = await supabase
      .from("training_months")
      .select("id, flyer_storage_path")
      .eq("month_key", formatted.month_key)
      .maybeSingle();

    if (existingErr) {
      throw new Error(`Gagal memeriksa bulan yang ada: ${existingErr.message}`);
    }

    const oldFlyerStoragePath = existingMonth?.flyer_storage_path ?? "";
    const newFlyerStoragePath = input.flyer_storage_path ?? "";

    // Upsert month row by month_key
    const { data: upsertedMonth, error: upsertMonthErr } = await supabase
      .from("training_months")
      .upsert(
        {
          month_key: formatted.month_key,
          label: formatted.label,
          short_label: formatted.short_label,
          title: input.title,
          flyer_url: input.flyer_url ?? "",
          flyer_storage_path: newFlyerStoragePath,
        },
        { onConflict: "month_key" }
      )
      .select("id")
      .single();

    if (upsertMonthErr || !upsertedMonth) {
      throw new Error(
        `Gagal menyimpan data bulan: ${upsertMonthErr?.message ?? "unknown error"}`
      );
    }

    const monthId: string = upsertedMonth.id;

    // Replace all existing programs (sessions cascade delete automatically)
    const { error: deleteProgramsErr } = await supabase
      .from("training_programs")
      .delete()
      .eq("month_id", monthId);

    if (deleteProgramsErr) {
      throw new Error(
        `Gagal memperbarui daftar program: ${deleteProgramsErr.message}`
      );
    }

    if (input.programs.length > 0) {
      const preparedPrograms = input.programs.map((program) => {
        const sessions = normalizeSessions(program.sessions);
        const firstDate =
          sessions.length > 0
            ? Math.min(...sessions.map((s) => s.day))
            : 99;
        return {
          row: {
            month_id: monthId,
            name: program.name,
            trainer: program.trainer,
            category: program.category,
            delivery_mode: program.delivery_mode,
            location: program.location,
            first_date: firstDate,
          },
          sessions,
        };
      });

      const { data: insertedPrograms, error: insertProgramsErr } = await supabase
        .from("training_programs")
        .insert(preparedPrograms.map((p) => p.row))
        .select("id");

      if (insertProgramsErr || !insertedPrograms) {
        throw new Error(
          `Gagal menyimpan program training: ${insertProgramsErr?.message ?? "unknown error"}`
        );
      }

      const sessionRows: {
        program_id: string;
        day: number;
        times: string[];
      }[] = [];

      insertedPrograms.forEach((inserted, index) => {
        const sessions = preparedPrograms[index]?.sessions ?? [];
        for (const session of sessions) {
          sessionRows.push({
            program_id: inserted.id,
            day: session.day,
            times: session.times,
          });
        }
      });

      if (sessionRows.length > 0) {
        const { error: insertSessionsErr } = await supabase
          .from("training_sessions")
          .insert(sessionRows);

        if (insertSessionsErr) {
          throw new Error(
            `Gagal menyimpan sesi jadwal: ${insertSessionsErr.message}`
          );
        }
      }
    }

    // Best-effort cleanup of replaced flyer file from Storage
    if (oldFlyerStoragePath && oldFlyerStoragePath !== newFlyerStoragePath) {
      const { error: removeErr } = await supabase.storage
        .from(FLYERS_BUCKET)
        .remove([oldFlyerStoragePath]);
      if (removeErr) {
        console.warn(
          `[months] Gagal menghapus flyer lama (${oldFlyerStoragePath}):`,
          removeErr.message
        );
      }
    }

    const payload = await getScheduleData();
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan data bulan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
