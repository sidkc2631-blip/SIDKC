// =============================================================
// LAPISAN FILE (sisi browser): unggah file kecil ke Supabase Storage,
// file besar langsung ke Google Drive. Halaman aplikasi cukup memanggil uploadFile()
// dan openStoredFile(); ke mana file disimpan diatur di sini dan di /api/files.
// =============================================================
import { config, formatBytes } from "./config";
import { getSupabase } from "./supabase/browser";
import type { StoredFile } from "./types";

export type FileArea = "umum" | "surat";

function safeName(name: string) {
  return name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "berkas";
}

export async function uploadFile(
  file: File,
  area: FileArea,
  onProgress?: (percent: number) => void
): Promise<StoredFile> {
  const maxBytes = config.maxFileSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`"${file.name}" berukuran ${formatBytes(file.size)}. Batas per file ${config.maxFileSizeMB} MB.`);
  }
  if (file.size === 0) throw new Error(`"${file.name}" kosong.`);

  const supabase = getSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Sesi login berakhir. Masuk kembali.");

  // ---- File kecil: Supabase Storage ----
  if (file.size <= config.smallFileMaxBytes) {
    const path = `${area}/${crypto.randomUUID()}/${safeName(file.name)}`;
    const { error } = await supabase.storage.from("berkas").upload(path, file, {
      contentType: file.type || "application/octet-stream",
    });
    if (error) throw new Error(`Gagal mengunggah "${file.name}": ${error.message}`);
    const { data, error: insertError } = await supabase
      .from("files")
      .insert({ name: file.name, size: file.size, provider: "supabase", ref: path, area, uploaded_by: auth.user.id })
      .select("id")
      .single();
    if (insertError || !data) throw new Error(`Gagal mencatat "${file.name}": ${insertError?.message ?? ""}`);
    onProgress?.(100);
    return { id: data.id, name: file.name, size: file.size };
  }

  // ---- File besar: Google Drive (browser mengunggah langsung ke Drive) ----
  const sessionResponse = await fetch("/api/files/drive-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, size: file.size, mime: file.type || "application/octet-stream", area }),
  });
  const session = await sessionResponse.json().catch(() => ({}));
  if (!sessionResponse.ok || !session.uploadUrl) {
    throw new Error(session.error ?? "Tidak dapat menyiapkan unggahan ke Google Drive.");
  }

  const driveId: string = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", session.uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error(`Unggahan "${file.name}" ke Google Drive terputus.`));
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && body.id) resolve(body.id as string);
        else reject(new Error(`Google Drive menolak unggahan (${xhr.status}).`));
      } catch {
        reject(new Error("Jawaban Google Drive tidak terbaca."));
      }
    };
    xhr.send(file);
  });

  const registerResponse = await fetch("/api/files/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ driveId, name: file.name, size: file.size, area }),
  });
  const registered = await registerResponse.json().catch(() => ({}));
  if (!registerResponse.ok || !registered.id) {
    throw new Error(registered.error ?? "Gagal mencatat file di Google Drive.");
  }
  return { id: registered.id, name: file.name, size: file.size };
}

// Membuka file lewat server, yang memeriksa hak akses dulu.
export function openStoredFile(file: StoredFile, download = false) {
  window.open(`/api/files/${file.id}${download ? "?download=1" : ""}`, "_blank", "noopener,noreferrer");
}
