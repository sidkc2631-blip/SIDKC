import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { config } from "../config";

// Klien dengan sesi pengguna yang sedang login (patuh pada aturan RLS).
export async function getUserClient(): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(config.supabase.url, config.supabase.publishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Dipanggil dari komponen server: abaikan, middleware yang memperbarui sesi.
        }
      },
    },
  });
}

// Klien dengan kunci service_role: MELEWATI RLS. Hanya untuk kode server yang sudah
// memeriksa hak akses sendiri. Kunci diambil dari pengaturan Vercel, bukan dari kode.
export function getAdminClient(): SupabaseClient {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY belum diisi di pengaturan Vercel.");
  return createClient(config.supabase.url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
