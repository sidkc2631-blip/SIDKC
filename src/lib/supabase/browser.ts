import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config";

let client: SupabaseClient | null = null;

// Klien Supabase untuk dipakai di browser (memakai sesi login pengguna).
export function getSupabase(): SupabaseClient {
  if (!client) client = createBrowserClient(config.supabase.url, config.supabase.publishableKey);
  return client;
}
