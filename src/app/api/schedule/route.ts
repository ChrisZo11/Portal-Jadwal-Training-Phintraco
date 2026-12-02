import { NextResponse } from "next/server";
import { getScheduleData } from "@/lib/schedule";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const payload = await getScheduleData();
    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memuat jadwal training.";
    return NextResponse.json(
      { error: message },
      {
        status: 500,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  }
}
