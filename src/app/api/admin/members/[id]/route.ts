import { NextResponse } from "next/server";
import { logAs, requireAdmin } from "../../../../../lib/server/auth";
import { getAdminClient } from "../../../../../lib/supabase/server";

type Ctx = { params: Promise<{ id: string }> };

// Mengubah email login anggota (hanya Admin).
export async function PATCH(request: Request, { params }: Ctx) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });

  const admin = getAdminClient();
  const updated = await admin.auth.admin.updateUserById(id, { email, email_confirm: true });
  if (updated.error) {
    const message = /already|registered|exists/i.test(updated.error.message) ? "Email ini sudah dipakai akun lain." : updated.error.message;
    return NextResponse.json({ error: message }, { status: 400 });
  }
  const { data: member, error } = await admin.from("members").update({ email }).eq("id", id).select("name").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  await logAs(auth.caller.name, "Akun", "Mengubah email login", `Akun ${member.name}`);
  return NextResponse.json({ ok: true });
}

// Menghapus akun anggota (hanya Admin). Nama pelaku di catatan lama tetap tersimpan sebagai teks.
export async function DELETE(_request: Request, { params }: Ctx) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;
  const { id } = await params;
  if (id === auth.caller.userId) return NextResponse.json({ error: "Anda tidak dapat menghapus akun Anda sendiri." }, { status: 400 });

  const admin = getAdminClient();
  const { data: member } = await admin.from("members").select("name, role").eq("id", id).maybeSingle();
  if (!member) return NextResponse.json({ error: "Anggota tidak ditemukan." }, { status: 404 });

  if (member.role === "admin") {
    const { count } = await admin.from("members").select("id", { count: "exact", head: true }).eq("role", "admin");
    if ((count ?? 0) <= 1) return NextResponse.json({ error: "Admin terakhir tidak dapat dihapus." }, { status: 400 });
  }

  const deleted = await admin.auth.admin.deleteUser(id); // baris members ikut terhapus (cascade)
  if (deleted.error) return NextResponse.json({ error: `Gagal menghapus akun: ${deleted.error.message}` }, { status: 400 });
  await logAs(auth.caller.name, "Akun", "Menghapus akun", `Akun anggota ${member.name}`);
  return NextResponse.json({ ok: true });
}
