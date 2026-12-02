import { NextResponse } from "next/server";
import { getPublicSupabaseClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    const supabase = getPublicSupabaseClient();
    const { error } = await supabase
      .from("site_settings")
      .select("id")
      .limit(1);

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message, timestamp },
        {
          status: 500,
          headers: { "Cache-Control": "no-store, max-age=0" },
        }
      );
    }

    return NextResponse.json(
      { ok: true, timestamp },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Health check failed.";
    return NextResponse.json(
      { ok: false, error: message, timestamp },
      {
        status: 500,
        headers: { "Cache-Control": "no-store, max-age=0" },
      }
    );
  }
}
