import { NextResponse } from "next/server";
import { config } from "../../../../lib/config";
import { requireMember } from "../../../../lib/server/auth";
import { driveConfigured, startResumableUpload } from "../../../../lib/server/drive";

const SURAT_ROLES = ["admin", "ketua", "wakil", "sekretaris"];

// Menyiapkan sesi unggah ke Google Drive. File dikirim browser langsung ke Drive
// (tidak lewat Vercel, yang membatasi ukuran permintaan sekitar 4,5 MB).
export async function POST(request: Request) {
  const auth = await requireMember();
  if ("error" in auth) return auth.error;

  const body = await request.json().catch(() => null);
  const name = String(body?.name ?? "").trim();
  const size = Number(body?.size ?? 0);
  const mime = String(body?.mime ?? "application/octet-stream");
  const area = body?.area === "surat" ? "surat" : "umum";

  if (!name || !(size > 0)) return NextResponse.json({ error: "Data file tidak lengkap." }, { status: 400 });
  if (size > config.maxFileSizeMB * 1024 * 1024) {
    return NextResponse.json({ error: `Ukuran file melebihi ${config.maxFileSizeMB} MB.` }, { status: 400 });
  }
  if (area === "surat" && !SURAT_ROLES.includes(auth.caller.role)) {
    return NextResponse.json({ error: "Anda tidak berhak mengunggah file surat." }, { status: 403 });
  }
  if (!driveConfigured()) {
    return NextResponse.json(
      { error: "Google Drive belum diatur. File di atas 1 MB belum bisa diunggah (lihat PANDUAN bagian Google Drive)." },
      { status: 503 }
    );
  }

  try {
    const origin = request.headers.get("origin") ?? new URL(request.url).origin;
    const uploadUrl = await startResumableUpload({ name, size, mime, origin });
    return NextResponse.json({ uploadUrl });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 502 });
  }
}
