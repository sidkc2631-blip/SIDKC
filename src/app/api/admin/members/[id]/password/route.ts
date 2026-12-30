import { NextResponse } from "next/server";
import { generatePassword, logAs, requireAdmin } from "../../../../../../lib/server/auth";
import { getAdminClient } from "../../../../../../lib/supabase/server";

// Mengatur ulang kata sandi anggota (hanya Admin). Sandi lama tidak pernah bisa dilihat;
// sandi baru dikirim sekali ke layar Admin.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const password = String(body.password ?? "") || generatePassword();
  if (password.length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });

  const admin = getAdminClient();
  const { data: member } = await admin.from("members").select("name").eq("id", id).maybeSingle();
  if (!member) return NextResponse.json({ error: "Anggota tidak ditemukan." }, { status: 404 });

  const updated = await admin.auth.admin.updateUserById(id, { password });
  if (updated.error) return NextResponse.json({ error: `Gagal mengganti sandi: ${updated.error.message}` }, { status: 400 });
  await logAs(auth.caller.name, "Akun", "Mengatur ulang sandi", `Sandi akun ${member.name} diganti`);
  return NextResponse.json({ password });
}
