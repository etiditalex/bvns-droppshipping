import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Read-only storefront client (anon key, no session). Returns null until Supabase is configured. */
export function publicClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
