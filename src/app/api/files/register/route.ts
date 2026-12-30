import { NextResponse } from "next/server";
import { config } from "../../../../lib/config";
import { requireMember } from "../../../../lib/server/auth";
import { getFileMeta } from "../../../../lib/server/drive";
import { getUserClient } from "../../../../lib/supabase/server";

// Mencatat file Drive yang baru diunggah ke tabel "files" (dicek dulu ada di folder organisasi).
export async function POST(request: Request) {
  const auth = await requireMember();
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const driveId = String(body?.driveId ?? "");
  const area = body?.area === "surat" ? "surat" : "umum";
  if (!/^[\w-]{10,}$/.test(driveId)) return NextResponse.json({ error: "ID file tidak valid." }, { status: 400 });

  const meta = await getFileMeta(driveId);
  if (!meta || !meta.parents?.includes(config.driveFolderId)) {
    return NextResponse.json({ error: "File tidak ditemukan di folder Google Drive organisasi." }, { status: 400 });
  }

  const supabase = await getUserClient(); // memakai sesi pengguna: RLS ikut memeriksa hak unggah
  const { data, error } = await supabase
    .from("files")
    .insert({
      name: meta.name,
      size: Number(meta.size ?? body?.size ?? 0),
      provider: "drive",
      ref: driveId,
      area,
      uploaded_by: auth.caller.userId,
    })
    .select("id")
    .single();
  if (error || !data) return NextResponse.json({ error: "Anda tidak berhak mengunggah file ini." }, { status: 403 });
  return NextResponse.json({ id: data.id });
}
