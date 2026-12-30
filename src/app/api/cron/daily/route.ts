import { NextResponse } from "next/server";
import { config } from "../../../../lib/config";
import {
  deleteFile,
  driveConfigured,
  findOrCreateFolder,
  listFolder,
  pingDrive,
  uploadSmall,
} from "../../../../lib/server/drive";
import { getAdminClient } from "../../../../lib/supabase/server";

export const maxDuration = 60;

// Dijalankan Vercel setiap hari (lihat vercel.json). Tugasnya:
// 1) menyentuh database agar proyek Supabase gratis tidak dijeda karena sepi,
// 2) menyentuh Google Drive agar izin akses tetap aktif,
// 3) setiap hari Minggu: membuat cadangan seluruh data ke folder "Backup" di Drive,
// 4) membersihkan file yatim (terunggah tetapi tidak dipakai data apa pun).
const BACKUP_TABLES = [
  "app_settings", "bidang", "members", "org_profile", "announcements", "piket", "programs", "agendas",
  "doc_categories", "bidang_docs", "transactions", "materials", "templates", "archives", "letters",
  "letter_counters", "change_logs", "files",
];

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Tidak diizinkan." }, { status: 401 });
  }

  const url = new URL(request.url);
  const force = url.searchParams.get("backup") === "1";
  const report: Record<string, unknown> = {};
  const admin = getAdminClient();

  // 1) Database
  try {
    const { count, error } = await admin.from("members").select("id", { count: "exact", head: true });
    if (error) throw error;
    report.database = `ok (${count} anggota)`;
  } catch (error) {
    report.database = `GAGAL: ${(error as Error).message}`;
  }

  // 2) Drive
  const drive = driveConfigured();
  if (drive) {
    try {
      report.drive = `ok (${await pingDrive()})`;
    } catch (error) {
      report.drive = `GAGAL: ${(error as Error).message}`;
    }
  } else {
    report.drive = "dilewati (belum diatur)";
  }

  // 3) Cadangan mingguan (Minggu menurut waktu Indonesia Barat)
  const wibDay = new Date(Date.now() + 7 * 3600 * 1000).getUTCDay();
  if (drive && (wibDay === 0 || force)) {
    try {
      const dump: Record<string, unknown> = { dibuat: new Date().toISOString(), versi: 1 };
      for (const table of BACKUP_TABLES) {
        const rows: unknown[] = [];
        for (let from = 0; ; from += 1000) {
          const { data, error } = await admin.from(table).select("*").range(from, from + 999);
          if (error) throw new Error(`${table}: ${error.message}`);
          rows.push(...(data ?? []));
          if (!data || data.length < 1000) break;
        }
        dump[table] = rows;
      }
      const folder = await findOrCreateFolder("Backup");
      const stamp = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
      await uploadSmall({ name: `cadangan-${stamp}.json`, body: JSON.stringify(dump), mime: "application/json", parentId: folder });
      // Hapus cadangan yang lebih tua dari 90 hari.
      const old = (await listFolder(folder)).filter((f) => Date.now() - new Date(f.createdTime).getTime() > 90 * 86400000);
      for (const file of old) await deleteFile(file.id);
      report.backup = `ok (cadangan-${stamp}.json, ${old.length} cadangan lama dihapus)`;
    } catch (error) {
      report.backup = `GAGAL: ${(error as Error).message}`;
    }
  } else {
    report.backup = drive ? "bukan hari Minggu" : "dilewati (Drive belum diatur)";
  }

  // 4) File yatim: terdaftar di tabel files lebih dari 2 hari tetapi tidak dirujuk data mana pun.
  try {
    const referenced = new Set<string>();
    const collect = (value: unknown) => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object" && "id" in value) referenced.add(String((value as { id: unknown }).id));
    };
    const sources: [string, string][] = [
      ["agendas", "files"], ["bidang_docs", "files"], ["transactions", "receipts"], ["materials", "files"],
      ["templates", "file"], ["archives", "file"], ["letters", "file"], ["programs", "report"],
    ];
    for (const [table, column] of sources) {
      for (let from = 0; ; from += 1000) {
        const { data, error } = await admin.from(table).select(column).range(from, from + 999);
        if (error) throw new Error(`${table}: ${error.message}`);
        for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
          const value = row[column];
          if (column === "report" && value && typeof value === "object") collect((value as { files?: unknown }).files);
          else collect(value);
        }
        if (!data || data.length < 1000) break;
      }
    }
    const cutoff = new Date(Date.now() - 2 * 86400000).toISOString();
    const { data: candidates, error } = await admin.from("files").select("id, provider, ref").lt("created_at", cutoff).limit(500);
    if (error) throw error;
    let removed = 0;
    for (const file of candidates ?? []) {
      if (referenced.has(file.id)) continue;
      if (file.provider === "supabase") await admin.storage.from("berkas").remove([file.ref]);
      else if (drive) await deleteFile(file.ref);
      await admin.from("files").delete().eq("id", file.id);
      removed += 1;
    }
    report.fileYatim = `${removed} dihapus`;
  } catch (error) {
    report.fileYatim = `GAGAL: ${(error as Error).message}`;
  }

  report.folderDrive = config.driveFolderId;
  return NextResponse.json(report);
}
