import { NextResponse } from "next/server";
import { getAdminClient, getUserClient } from "../supabase/server";

export interface Caller {
  userId: string;
  name: string;
  role: string;
}

// Memastikan pemanggil sudah login dan terdaftar sebagai anggota. Mengembalikan data pemanggil
// atau jawaban galat yang siap dikirim.
export async function requireMember(): Promise<{ caller: Caller } | { error: NextResponse }> {
  const supabase = await getUserClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { error: NextResponse.json({ error: "Belum masuk." }, { status: 401 }) };
  const { data: member } = await supabase.from("members").select("name, role").eq("id", data.user.id).maybeSingle();
  if (!member) return { error: NextResponse.json({ error: "Akun tidak terdaftar sebagai anggota." }, { status: 403 }) };
  return { caller: { userId: data.user.id, name: member.name, role: member.role } };
}

export async function requireAdmin(): Promise<{ caller: Caller } | { error: NextResponse }> {
  const result = await requireMember();
  if ("error" in result) return result;
  if (result.caller.role !== "admin") {
    return { error: NextResponse.json({ error: "Hanya Admin yang boleh melakukan ini." }, { status: 403 }) };
  }
  return result;
}

export async function logAs(actor: string, area: string, action: string, detail: string) {
  const admin = getAdminClient();
  await admin.rpc("catat_oleh", { p_actor: actor, p_area: area, p_action: action, p_detail: detail });
}

export function generatePassword(length = 10) {
  const chars = "abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRTUVWXYZ2346789";
  const bytes = crypto.getRandomValues(new Uint32Array(length));
  return Array.from(bytes, (n) => chars[n % chars.length]).join("");
}
