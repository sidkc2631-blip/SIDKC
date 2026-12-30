import { NextResponse } from "next/server";
import { generatePassword, logAs, requireAdmin } from "../../../../lib/server/auth";
import { getAdminClient } from "../../../../lib/supabase/server";

const ROLES = ["admin", "ketua", "wakil", "sekretaris", "bendahara", "ketua_bidang", "anggota"];

// Membuat akun anggota baru (hanya Admin).
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Data tidak terbaca." }, { status: 400 });

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "") || generatePassword();
  const role = String(body.role ?? "anggota");
  const needsBidang = role === "ketua_bidang" || role === "anggota";
  const bidangId = needsBidang ? (body.bidangId ? String(body.bidangId) : null) : null;

  if (!name) return NextResponse.json({ error: "Nama wajib diisi." }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ error: "Kata sandi minimal 8 karakter." }, { status: 400 });
  if (!ROLES.includes(role)) return NextResponse.json({ error: "Peran tidak valid." }, { status: 400 });
  if (needsBidang && !bidangId) return NextResponse.json({ error: "Pilih bidang untuk peran ini." }, { status: 400 });

  const admin = getAdminClient();

  if (role === "ketua_bidang") {
    const { data: existing } = await admin.from("members").select("name").eq("role", "ketua_bidang").eq("bidang_id", bidangId).maybeSingle();
    if (existing) {
      return NextResponse.json({ error: `Bidang ini sudah punya Ketua Bidang (${existing.name}).` }, { status: 409 });
    }
  }

  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error || !created.data.user) {
    const message = /already|registered|exists/i.test(created.error?.message ?? "")
      ? "Email ini sudah dipakai akun lain."
      : `Gagal membuat akun: ${created.error?.message ?? "tidak diketahui"}`;
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { error } = await admin.from("members").insert({
    id: created.data.user.id,
    name,
    email,
    role,
    bidang_id: bidangId,
    birth_place: String(body.birthPlace ?? "").trim(),
    birth_date: body.birthDate ? String(body.birthDate) : null,
    rank: String(body.rank ?? "").trim(),
    nta: String(body.nta ?? "").trim(),
    member_status: String(body.memberStatus ?? "Aktif").trim() || "Aktif",
    photo: body.photo ? String(body.photo) : null,
  });
  if (error) {
    await admin.auth.admin.deleteUser(created.data.user.id); // batalkan agar tidak ada akun tanpa data anggota
    return NextResponse.json({ error: `Gagal menyimpan data anggota: ${error.message}` }, { status: 400 });
  }

  await logAs(auth.caller.name, "Akun", "Membuat akun", `Akun anggota ${name}`);
  return NextResponse.json({ id: created.data.user.id, password });
}
