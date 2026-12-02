import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getScheduleData } from "@/lib/schedule";
import { getAdminSupabaseClient } from "@/lib/supabase";
import { formatFirstZodIssue, updateSettingsSchema } from "@/lib/validators";

export async function PUT(request: Request) {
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

  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    const message = formatFirstZodIssue(
      parsed.error,
      "Data pengaturan tidak valid."
    );
    return NextResponse.json(
      { error: message, details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const supabase = getAdminSupabaseClient();
    const { error: upsertErr } = await supabase.from("site_settings").upsert(
      {
        id: 1,
        register_url: parsed.data.register_url,
        note: parsed.data.note,
        contacts: parsed.data.contacts,
        emails: parsed.data.emails,
        site_url: parsed.data.site_url,
      },
      { onConflict: "id" }
    );

    if (upsertErr) {
      throw new Error(`Gagal menyimpan pengaturan: ${upsertErr.message}`);
    }

    const payload = await getScheduleData();
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan pengaturan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
