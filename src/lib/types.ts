export type Role =
  | "admin"
  | "ketua"
  | "wakil"
  | "sekretaris"
  | "bendahara"
  | "ketua_bidang"
  | "anggota";

export interface Bidang {
  id: string;
  name: string;
  color: string;
}

export interface Member {
  id: string;
  name: string;
  birthPlace: string;
  birthDate: string; // YYYY-MM-DD
  rank: string; // pangkat (teks bebas)
  nta: string; // Nomor Tanda Anggota
  memberStatus: string; // status kepengurusan (teks bebas)
  role: Role;
  bidangId: string | null; // wajib untuk Ketua Bidang dan Anggota; kosong untuk pengurus inti
  email: string;
  photo: string | null; // foto kecil (data URL) yang disimpan di database
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  date: string; // YYYY-MM-DD
}

// key = indeks hari "0" (Senin) sampai "6" (Minggu), value = daftar id anggota
export type Piket = Record<string, string[]>;

// Referensi ke file yang sudah diunggah (baris di tabel "files").
export interface StoredFile {
  id: string;
  name: string;
  size: number;
}

export type ProgramType = "tahunan" | "biasa";

export interface ProgramReport {
  text: string;
  files: StoredFile[];
  updatedAt: string; // ISO
}

export type ProgramStatus = "belum" | "proses" | "terlaksana";

export interface ProgramItem {
  id: string;
  bidangId: string | null; // null = program kerja organisasi
  tahun: number;
  status: ProgramStatus;
  links: string[]; // tautan Google Drive
  type: ProgramType;
  name: string;
  description: string;
  penanggungJawab: string;
  totalAnggaran: number; // khusus program tahunan
  report: ProgramReport | null; // khusus program tahunan
  createdAt: string; // ISO
}

export type TransactionType = "masuk" | "keluar";

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  receipts: StoredFile[];
  createdAt: string; // ISO
}

export interface Material {
  id: string;
  title: string;
  description: string;
  files: StoredFile[];
  link: string;
  createdAt: string; // ISO
}

export type TemplateCategory = "Surat" | "Proposal" | "LPJ" | "Nota Dinas";

export interface TemplateItem {
  id: string;
  category: TemplateCategory;
  name: string;
  description: string;
  file: StoredFile | null;
  createdAt: string; // ISO
}

export type ArchiveKind = "proposal" | "lpj";

export interface ArchiveDoc {
  id: string;
  kind: ArchiveKind;
  number: string;
  date: string; // YYYY-MM-DD
  subject: string;
  file: StoredFile | null;
  createdAt: string; // ISO
}

export type LetterKind = "masuk" | "keluar" | "nota";

export interface Letter {
  id: string;
  kind: LetterKind;
  number: string;
  date: string; // YYYY-MM-DD
  receivedDate?: string; // khusus surat masuk
  party: string; // pengirim (masuk) atau tujuan (keluar/nota dinas)
  subject: string;
  file: StoredFile | null;
  createdAt: string; // ISO
}

export type AgendaStatus = "terjadwal" | "selesai" | "batal";

export interface Agenda {
  id: string;
  bidangId: string | null; // null = agenda organisasi
  title: string;
  date: string; // YYYY-MM-DD, boleh kosong
  startTime: string; // HH:MM, boleh kosong
  endTime: string;
  place: string;
  notes: string;
  status: AgendaStatus;
  files: StoredFile[];
  delegateIds: string[]; // utusan dari daftar anggota
  delegateNames: string[]; // utusan yang diketik bebas
  createdAt: string; // ISO
}

export interface DocCategory {
  id: string;
  bidangId: string;
  name: string;
}

export interface BidangDoc {
  id: string;
  bidangId: string;
  categoryId: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  files: StoredFile[];
  link: string;
  createdAt: string; // ISO
}

export interface ChangeLog {
  id: string;
  at: string; // ISO
  actor: string; // nama pelaku disimpan sebagai teks
  area: string;
  action: string;
  detail: string;
}

export interface AppData {
  bidang: Bidang[];
  members: Member[];
  announcements: Announcement[];
  piket: Piket;
  vision: string;
  missions: string[];
  programs: ProgramItem[];
  transactions: Transaction[];
  materials: Material[];
  templates: TemplateItem[];
  archives: ArchiveDoc[];
  letters: Letter[];
  agendas: Agenda[];
  docCategories: DocCategory[];
  bidangDocs: BidangDoc[];
  logs: ChangeLog[];
}
