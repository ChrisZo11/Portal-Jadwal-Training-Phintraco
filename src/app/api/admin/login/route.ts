import { NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  getClientIp,
  recordLoginAttempt,
  resetLoginRateLimit,
  setAdminSessionCookie,
  verifyAdminPin,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rateLimit = checkLoginRateLimit(ip);

  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan login. Coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
        retryAfter: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Format permintaan tidak valid." },
      { status: 400 }
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "PIN wajib diisi.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  if (!verifyAdminPin(parsed.data.pin)) {
    recordLoginAttempt(ip);
    return NextResponse.json(
      { error: "PIN admin salah. Silakan coba lagi." },
      { status: 401 }
    );
  }

  try {
    resetLoginRateLimit(ip);
    await setAdminSessionCookie();
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal membuat sesi login admin.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
