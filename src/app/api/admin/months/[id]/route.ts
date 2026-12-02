import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getScheduleData } from "@/lib/schedule";
import { FLYERS_BUCKET, getAdminSupabaseClient } from "@/lib/supabase";
import { MONTH_KEY_REGEX } from "@/types/schedule";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json(
      { error: "Sesi admin tidak valid atau sudah berakhir." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const identifier = id?.trim();

  if (
    !identifier ||
    (!UUID_REGEX.test(identifier) && !MONTH_KEY_REGEX.test(identifier))
  ) {
    return NextResponse.json(
      { error: "ID bulan tidak valid." },
      { status: 400 }
    );
  }

  try {
    const supabase = getAdminSupabaseClient();
    const lookupColumn = UUID_REGEX.test(identifier) ? "id" : "month_key";

    const { data: month, error: lookupErr } = await supabase
      .from("training_months")
      .select("id, flyer_storage_path")
      .eq(lookupColumn, identifier)
      .maybeSingle();

    if (lookupErr) {
      throw new Error(`Gagal mencari data bulan: ${lookupErr.message}`);
    }

    if (!month) {
      return NextResponse.json(
        { error: "Bulan tidak ditemukan." },
        { status: 404 }
      );
    }

    const { error: deleteErr } = await supabase
      .from("training_months")
      .delete()
      .eq("id", month.id);

    if (deleteErr) {
      throw new Error(`Gagal menghapus bulan: ${deleteErr.message}`);
    }

    if (month.flyer_storage_path) {
      const { error: removeErr } = await supabase.storage
        .from(FLYERS_BUCKET)
        .remove([month.flyer_storage_path]);
      if (removeErr) {
        console.warn(
          `[months/delete] Gagal menghapus file flyer (${month.flyer_storage_path}):`,
          removeErr.message
        );
      }
    }

    const payload = await getScheduleData();
    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus bulan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
