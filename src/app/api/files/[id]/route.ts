import { NextResponse } from "next/server";
import { downloadFile } from "../../../../lib/server/drive";
import { getAdminClient, getUserClient } from "../../../../lib/supabase/server";

export const maxDuration = 60;

const INLINE_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

function extOf(name: string) {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i + 1).toLowerCase() : "";
}

// Membuka/mengunduh file. Baris file dibaca dengan sesi pengguna, jadi aturan RLS
// (mis. file surat hanya untuk Admin/Ketua/Wakil/Sekretaris) ikut berlaku.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Alamat file tidak valid." }, { status: 400 });

  const supabase = await getUserClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return NextResponse.json({ error: "Belum masuk." }, { status: 401 });

  const { data: file } = await supabase.from("files").select("name, size, provider, ref").eq("id", id).maybeSingle();
  if (!file) return NextResponse.json({ error: "File tidak ditemukan atau Anda tidak berhak membukanya." }, { status: 404 });

  const forceDownload = new URL(request.url).searchParams.get("download") === "1";
  const ext = extOf(file.name);
  const inlineType = INLINE_TYPES[ext];
  const disposition = `${forceDownload || !inlineType ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(file.name)}`;

  if (file.provider === "supabase") {
    const admin = getAdminClient();
    const { data, error } = await admin.storage.from("berkas").createSignedUrl(file.ref, 60, {
      download: forceDownload || !inlineType ? file.name : undefined,
    });
    if (error || !data) return NextResponse.json({ error: "File tidak ditemukan di penyimpanan." }, { status: 404 });
    return NextResponse.redirect(data.signedUrl);
  }

  // Google Drive: isi file dialirkan lewat server agar file tetap privat.
  try {
    const upstream = await downloadFile(file.ref);
    if (!upstream.ok || !upstream.body) {
      return NextResponse.json({ error: "File tidak dapat diambil dari Google Drive." }, { status: 502 });
    }
    const headers = new Headers({
      "Content-Type": inlineType ?? "application/octet-stream",
      "Content-Disposition": disposition,
      "Cache-Control": "private, max-age=0, no-store",
    });
    const length = upstream.headers.get("content-length");
    if (length) headers.set("Content-Length", length);
    return new Response(upstream.body, { headers });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}
