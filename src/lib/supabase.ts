import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const FLYERS_BUCKET = "flyers";

function getSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL environment variable. Please configure it in .env.local."
    );
  }
  return url;
}

/**
 * Server-side Supabase client using the publishable (anon) key.
 * Safe for public read-only queries covered by RLS SELECT policies,
 * and works even before SUPABASE_SERVICE_ROLE_KEY is configured.
 */
export function getPublicSupabaseClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY environment variable. Please configure it in .env.local."
    );
  }

  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Server-only Supabase admin client using the service_role key.
 * Required for all write mutations (INSERT/UPDATE/DELETE) and Storage uploads/deletes.
 */
export function getAdminSupabaseClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY belum dikonfigurasi di server. Tambahkan Service Role Key dari Supabase Dashboard ke environment variable."
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
