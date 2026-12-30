// =============================================================
// LAPISAN GOOGLE DRIVE (sisi server). Memakai OAuth milik pemilik akun Google
// (refresh token), karena akun layanan tidak punya kuota di Drive pribadi.
// Rahasia dibaca dari pengaturan Vercel: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
// GOOGLE_REFRESH_TOKEN.
// =============================================================
import { config } from "../config";

let cached: { token: string; expiresAt: number } | null = null;

export function driveConfigured() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN &&
      !config.driveFolderId.includes("GANTI-")
  );
}

export async function getDriveToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  if (!driveConfigured()) {
    throw new Error("Google Drive belum diatur (periksa GOOGLE_* di Vercel dan driveFolderId di config.ts).");
  }
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
  });
  const json = await response.json();
  if (!response.ok || !json.access_token) {
    throw new Error(
      `Google menolak izin akses (${json.error ?? response.status}). Refresh token mungkin kedaluwarsa atau dicabut; buat ulang sesuai PANDUAN.`
    );
  }
  cached = { token: json.access_token, expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return cached.token;
}

async function authHeaders() {
  return { Authorization: `Bearer ${await getDriveToken()}` };
}

// Membuka sesi unggah bertahap; browser lalu mengirim file langsung ke alamat yang dikembalikan.
export async function startResumableUpload(opts: {
  name: string;
  size: number;
  mime: string;
  origin: string;
  parentId?: string;
}): Promise<string> {
  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size",
    {
      method: "POST",
      headers: {
        ...(await authHeaders()),
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": opts.mime,
        "X-Upload-Content-Length": String(opts.size),
        Origin: opts.origin, // agar browser dari alamat ini boleh mengunggah (CORS)
      },
      body: JSON.stringify({ name: opts.name, parents: [opts.parentId ?? config.driveFolderId] }),
    }
  );
  const location = response.headers.get("location");
  if (!response.ok || !location) {
    throw new Error(`Google Drive menolak membuat sesi unggah (${response.status}).`);
  }
  return location;
}

export async function getFileMeta(id: string): Promise<{ id: string; name: string; size?: string; parents?: string[]; mimeType?: string } | null> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,size,parents,mimeType`,
    { headers: await authHeaders() }
  );
  if (!response.ok) return null;
  return response.json();
}

// Mengalirkan isi file dari Drive (dipakai route unduh).
export async function downloadFile(id: string): Promise<Response> {
  return fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media`, {
    headers: await authHeaders(),
  });
}

export async function deleteFile(id: string): Promise<boolean> {
  const response = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: await authHeaders(),
  });
  return response.ok || response.status === 404;
}

// Panggilan ringan agar token tetap dipakai secara berkala.
export async function pingDrive(): Promise<string> {
  const response = await fetch("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)", {
    headers: await authHeaders(),
  });
  if (!response.ok) throw new Error(`Drive about gagal (${response.status})`);
  const json = await response.json();
  return json.user?.emailAddress ?? "ok";
}

export async function findOrCreateFolder(name: string, parentId = config.driveFolderId): Promise<string> {
  const q = encodeURIComponent(
    `name='${name.replace(/'/g, "\\'")}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const found = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`, {
    headers: await authHeaders(),
  });
  const list = await found.json();
  if (list.files?.[0]?.id) return list.files[0].id;
  const created = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { ...(await authHeaders()), "Content-Type": "application/json" },
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", parents: [parentId] }),
  });
  const json = await created.json();
  if (!json.id) throw new Error("Gagal membuat folder di Google Drive.");
  return json.id;
}

// Mengunggah isi kecil (misalnya berkas cadangan JSON) sekaligus.
export async function uploadSmall(opts: { name: string; body: string; mime: string; parentId: string }): Promise<string> {
  const boundary = "dkc" + Math.random().toString(36).slice(2);
  const metadata = JSON.stringify({ name: opts.name, parents: [opts.parentId] });
  const payload =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: ${opts.mime}\r\n\r\n${opts.body}\r\n--${boundary}--`;
  const response = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id", {
    method: "POST",
    headers: { ...(await authHeaders()), "Content-Type": `multipart/related; boundary=${boundary}` },
    body: payload,
  });
  const json = await response.json();
  if (!response.ok || !json.id) throw new Error(`Unggah cadangan ke Drive gagal (${response.status}).`);
  return json.id;
}

export async function listFolder(parentId: string): Promise<{ id: string; name: string; createdTime: string }[]> {
  const q = encodeURIComponent(`'${parentId}' in parents and trashed=false`);
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,createdTime)&pageSize=200`,
    { headers: await authHeaders() }
  );
  const json = await response.json();
  return json.files ?? [];
}
