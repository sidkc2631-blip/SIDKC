// =============================================================
// KONFIGURASI APLIKASI
// Ubah nama organisasi, periode, dan format nomor surat di file ini.
// Nilai di bawah masih contoh; silakan diganti.
// =============================================================

export const ROMAN_MONTHS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

export const dayNames = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export const config = {
  // ---------------------------------------------------------------
  // SAMBUNGAN KE SUPABASE (kedua nilai ini BOLEH publik, aman ditaruh di sini
  // karena data dilindungi aturan RLS di database).
  // Supabase > Project Settings > API:
  //   - Project URL
  //   - Publishable key (kunci "anon"/"publishable"). JANGAN isi dengan secret/service_role key!
  // ---------------------------------------------------------------
  supabase: {
    url: "https://rspejfourzolvpmmhwku.supabase.co",
    publishableKey: "sb_publishable_2u9rdhrZuzynhZF4CdwYvA_sK1pa13Y",
  },

  // ---------------------------------------------------------------
  // GOOGLE DRIVE (file di atas 1 MB). ID folder boleh publik.
  // Buka folder di Google Drive, ID adalah bagian akhir alamat:
  //   https://drive.google.com/drive/folders/<ID-FOLDER>
  // Kunci rahasia Google (client secret, refresh token) TIDAK di sini, tetapi di pengaturan Vercel.
  // ---------------------------------------------------------------
  driveFolderId: "https://drive.google.com/drive/folders/1VLxJj7mpr1uXzySipNv3Yc8n48n7Jqqn?usp=sharing",

  // File sampai ukuran ini disimpan di Supabase Storage; yang lebih besar ke Google Drive.
  smallFileMaxBytes: 1 * 1024 * 1024,

  // Batas ukuran satu file (MB).
  maxFileSizeMB: 100,

  // Nama organisasi yang tampil di aplikasi.
  orgName: "Dewan Kerja Cabang Temanggung",

  // Label periode kepengurusan (teks biasa, tampil di menu samping dan halaman masuk).
  period: "Periode 2026–2031",

  // Nama aplikasi untuk judul tab browser.
  appName: "Sistem Informasi DKC",

  // Bahasa dan format uang.
  currency: "IDR",
  locale: "id-ID",

  // Zona waktu organisasi.
  timeZone: "Asia/Jakarta",

  // Matikan modul dengan mengubah nilainya menjadi false.
  modules: {
    dashboard: true,
    agenda: true,
    anggota: true,
    program: true,
    bidang: true,
    keuangan: true,
    materi: true,
    surat: true,
  },
};

// Singkatan di nomor surat (DKC) diatur di database: tabel app_settings, kunci letter_short_name.
// Lihat PANDUAN bagian "Mengubah singkatan nomor surat".

export const isConfigured =
  !config.supabase.url.includes("GANTI-") && !config.supabase.publishableKey.includes("GANTI-");

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value: string | null | undefined, style: "long" | "short" = "long") {
  if (!value) return "-";
  const date = parseDate(value);
  if (!date) return "-";
  return new Intl.DateTimeFormat(
    config.locale,
    style === "long"
      ? { dateStyle: "long", timeZone: config.timeZone }
      : { day: "numeric", month: "short", year: "numeric", timeZone: config.timeZone }
  ).format(date);
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";
  const date = parseDate(value);
  if (!date) return "-";
  return new Intl.DateTimeFormat(config.locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: config.timeZone,
  }).format(date);
}

export function formatRupiah(value: number) {
  return new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.currency,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function monthKeyOf(dateStr: string) {
  return dateStr.slice(0, 7);
}

export function formatMonthKey(key: string) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month) return key;
  return new Intl.DateTimeFormat(config.locale, {
    month: "long",
    year: "numeric",
    timeZone: config.timeZone,
  }).format(new Date(year, month - 1, 1));
}

export function monthShortOf(dateStr: string | null | undefined) {
  const date = parseDate(dateStr);
  if (!date) return "-";
  return new Intl.DateTimeFormat(config.locale, { month: "short", timeZone: config.timeZone }).format(date);
}

export function dayNumberOf(dateStr: string | null | undefined) {
  const date = parseDate(dateStr);
  if (!date) return "-";
  return new Intl.DateTimeFormat(config.locale, { day: "numeric", timeZone: config.timeZone }).format(date);
}
