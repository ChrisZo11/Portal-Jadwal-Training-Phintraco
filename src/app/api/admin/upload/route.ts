import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { FLYERS_BUCKET, getAdminSupabaseClient } from "@/lib/supabase";
import { monthKeySchema } from "@/lib/validators";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function sanitizeBaseName(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, "");
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return cleaned || "flyer";
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json(
      { error: "Sesi admin tidak valid atau sudah berakhir." },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Format upload harus multipart/form-data." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const rawMonthKey = formData.get("monthKey");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "File gambar flyer wajib dipilih." },
      { status: 400 }
    );
  }

  const parsedMonthKey = monthKeySchema.safeParse(
    typeof rawMonthKey === "string" ? rawMonthKey : ""
  );
  if (!parsedMonthKey.success) {
    return NextResponse.json(
      { error: "Parameter monthKey tidak valid (harus YYYY-MM)." },
      { status: 400 }
    );
  }

  const ext = ALLOWED_MIME_TO_EXT[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Format gambar harus JPG, PNG, atau WebP." },
      { status: 400 }
    );
  }

  if (file.size <= 0) {
    return NextResponse.json(
      { error: "File gambar kosong." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: "Ukuran file flyer maksimal 5 MB." },
      { status: 400 }
    );
  }

  try {
    const supabase = getAdminSupabaseClient();
    const sanitizedName = sanitizeBaseName(file.name);
    const storagePath = `${parsedMonthKey.data}/${Date.now()}-${sanitizedName}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadErr } = await supabase.storage
      .from(FLYERS_BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadErr) {
      throw new Error(`Gagal mengunggah flyer ke storage: ${uploadErr.message}`);
    }

    const { data: publicUrlData } = supabase.storage
      .from(FLYERS_BUCKET)
      .getPublicUrl(storagePath);

    return NextResponse.json(
      {
        url: publicUrlData.publicUrl,
        storagePath,
      },
      { status: 200 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengunggah flyer.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
