import { z } from "zod";
import { isValidOptionalHttpsUrl } from "@/lib/url";
import { MONTH_KEY_REGEX } from "@/types/schedule";

/**
 * Validates that a URL is either an empty string or a valid https:// URL
 * to prevent javascript: / data: XSS payloads.
 */
export const httpsUrlOrEmptySchema = z
  .string()
  .trim()
  .max(2048, "URL terlalu panjang")
  .refine(isValidOptionalHttpsUrl, {
    message: "URL harus diawali https:// atau dikosongkan",
  });

export const monthKeySchema = z
  .string()
  .trim()
  .regex(MONTH_KEY_REGEX, "Format bulan harus YYYY-MM (contoh: 2026-12)");

export const deliveryModeSchema = z
  .enum(["", "offline", "online", "hybrid"])
  .default("");

export const programCategorySchema = z
  .enum(["", "mandatory_online", "assessment", "improvement"])
  .default("");

export const loginSchema = z.object({
  pin: z.string().trim().min(1, "PIN wajib diisi").max(64, "PIN terlalu panjang"),
});

export const upsertSessionSchema = z.object({
  day: z
    .number({ invalid_type_error: "Tanggal harus berupa angka" })
    .int("Tanggal harus bilangan bulat")
    .min(1, "Tanggal minimal 1")
    .max(31, "Tanggal maksimal 31"),
  times: z
    .array(z.string().trim().min(1, "Jam tidak boleh kosong").max(50))
    .default([]),
});

export const upsertProgramSchema = z.object({
  id: z.string().trim().optional(),
  name: z
    .string()
    .trim()
    .min(1, "Nama program wajib diisi")
    .max(200, "Nama program maksimal 200 karakter"),
  trainer: z
    .string()
    .trim()
    .max(150, "Nama trainer maksimal 150 karakter")
    .default(""),
  category: programCategorySchema.optional().default(""),
  delivery_mode: deliveryModeSchema.optional().default(""),
  location: z
    .string()
    .trim()
    .max(150, "Lokasi maksimal 150 karakter")
    .optional()
    .default(""),
  sessions: z.array(upsertSessionSchema).default([]),
});

export const upsertMonthSchema = z.object({
  month_key: monthKeySchema,
  title: z
    .string()
    .trim()
    .min(1, "Judul program wajib diisi")
    .max(150, "Judul program maksimal 150 karakter"),
  flyer_url: httpsUrlOrEmptySchema.optional().default(""),
  flyer_storage_path: z.string().trim().max(500).optional().default(""),
  programs: z.array(upsertProgramSchema).default([]),
});

export const updateSettingsSchema = z.object({
  register_url: httpsUrlOrEmptySchema.default(""),
  note: z.string().trim().max(1000, "Catatan maksimal 1000 karakter").default(""),
  contacts: z
    .string()
    .trim()
    .max(500, "Kontak maksimal 500 karakter")
    .default(""),
  emails: z.string().trim().max(500, "Email maksimal 500 karakter").default(""),
  site_url: httpsUrlOrEmptySchema.default(""),
});

/**
 * Formats the first validation issue from a `ZodError` into a concise Indonesian message.
 */
export function formatFirstZodIssue(error: z.ZodError, fallback: string): string {
  const firstIssue = error.issues[0];
  if (!firstIssue) return fallback;
  const path = firstIssue.path.join(".");
  return path ? `${path}: ${firstIssue.message}` : firstIssue.message;
}
