import crypto from "crypto";
import { cookies } from "next/headers";

export const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const RATE_LIMIT_MAX_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

interface RateLimitEntry {
  attempts: number;
  resetAt: number;
}

const loginRateLimitStore = new Map<string, RateLimitEntry>();

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "SESSION_SECRET belum dikonfigurasi di environment variable server."
    );
  }
  return secret;
}

/**
 * Constant-time PIN verification against process.env.ADMIN_PIN.
 * Hashes both values with SHA-256 first so timingSafeEqual always compares
 * fixed 32-byte buffers without leaking PIN length.
 */
export function verifyAdminPin(inputPin: string): boolean {
  const expectedPin = process.env.ADMIN_PIN?.trim();
  if (!expectedPin || !inputPin) {
    return false;
  }

  const inputHash = crypto.createHash("sha256").update(inputPin.trim()).digest();
  const expectedHash = crypto.createHash("sha256").update(expectedPin).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

function signPayload(payload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
}

function createSessionToken(): string {
  const secret = getSessionSecret();
  const issuedAt = Date.now();
  const expiresAt = issuedAt + SESSION_TTL_SECONDS * 1000;
  const nonce = crypto.randomBytes(16).toString("base64url");
  const payload = `${issuedAt}.${expiresAt}.${nonce}`;
  const signature = signPayload(payload, secret);
  return `${payload}.${signature}`;
}

function verifySessionToken(token: string): boolean {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || !token) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 4) {
    return false;
  }

  const [issuedAtStr, expiresAtStr, nonce, providedSig] = parts;
  if (!issuedAtStr || !expiresAtStr || !nonce || !providedSig) {
    return false;
  }

  const expiresAt = Number(expiresAtStr);
  if (!Number.isFinite(expiresAt) || Date.now() >= expiresAt) {
    return false;
  }

  const payload = `${issuedAtStr}.${expiresAtStr}.${nonce}`;
  const expectedSig = signPayload(payload, secret);

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Sets the signed HttpOnly admin_session cookie (12h TTL).
 */
export async function setAdminSessionCookie(): Promise<void> {
  const token = createSessionToken();
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/**
 * Clears the admin_session cookie.
 */
export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Checks whether the current request has a valid, unexpired admin_session cookie.
 */
export async function isAdminAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) {
    return false;
  }
  return verifySessionToken(token);
}

/**
 * Extracts client IP from standard proxy headers for rate limiting.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function pruneExpiredRateLimits(now: number): void {
  if (loginRateLimitStore.size < 200) return;
  for (const [key, entry] of loginRateLimitStore.entries()) {
    if (now >= entry.resetAt) {
      loginRateLimitStore.delete(key);
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Checks whether an IP is currently rate-limited for admin login (max 10 attempts / 5 min).
 */
export function checkLoginRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  pruneExpiredRateLimits(now);

  const entry = loginRateLimitStore.get(ip);
  if (!entry || now >= entry.resetAt) {
    if (entry) loginRateLimitStore.delete(ip);
    return {
      allowed: true,
      remaining: RATE_LIMIT_MAX_ATTEMPTS,
      retryAfterSeconds: 0,
    };
  }

  if (entry.attempts >= RATE_LIMIT_MAX_ATTEMPTS) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, RATE_LIMIT_MAX_ATTEMPTS - entry.attempts),
    retryAfterSeconds: 0,
  };
}

/**
 * Records a failed login attempt for the given IP.
 */
export function recordLoginAttempt(ip: string): void {
  const now = Date.now();
  const entry = loginRateLimitStore.get(ip);
  if (!entry || now >= entry.resetAt) {
    loginRateLimitStore.set(ip, {
      attempts: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
  } else {
    entry.attempts += 1;
  }
}

/**
 * Clears rate limit state for an IP after a successful login.
 */
export function resetLoginRateLimit(ip: string): void {
  loginRateLimitStore.delete(ip);
}
