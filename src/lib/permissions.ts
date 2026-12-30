import type { ProgramItem, Role } from "./types";

export type { Role } from "./types";

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  ketua: "Ketua",
  wakil: "Wakil Ketua",
  sekretaris: "Sekretaris",
  bendahara: "Bendahara",
  ketua_bidang: "Ketua Bidang",
  anggota: "Anggota",
};

export const ROLE_ORDER: Role[] = [
  "admin",
  "ketua",
  "wakil",
  "sekretaris",
  "bendahara",
  "ketua_bidang",
  "anggota",
];

export type Tone = "violet" | "green" | "gray" | "amber" | "red" | "sky" | "indigo" | "rose";

export const ROLE_TONE: Record<Role, Tone> = {
  admin: "rose",
  ketua: "amber",
  wakil: "sky",
  sekretaris: "violet",
  bendahara: "green",
  ketua_bidang: "indigo",
  anggota: "gray",
};

export function roleLabel(role: Role) {
  return ROLE_LABEL[role] ?? role;
}

export type ModuleKey =
  | "dashboard"
  | "agenda"
  | "anggota"
  | "program"
  | "bidang"
  | "keuangan"
  | "materi"
  | "surat";

// Surat & Template hanya terlihat oleh Admin, Ketua, Wakil Ketua, dan Sekretaris.
const SURAT_ROLES: Role[] = ["admin", "ketua", "wakil", "sekretaris"];
const PENUH_ROLES: Role[] = ["admin", "ketua", "wakil"];

export function canView(role: Role, mod: ModuleKey): boolean {
  if (mod === "surat") return SURAT_ROLES.includes(role);
  return true;
}

// Hak ubah data per modul (bagian organisasi, bukan isi tiap bidang).
export function canEdit(role: Role, mod: ModuleKey): boolean {
  switch (mod) {
    case "dashboard":
    case "agenda":
    case "materi":
    case "surat":
      return SURAT_ROLES.includes(role);
    case "program":
      return PENUH_ROLES.includes(role);
    case "keuangan":
      return role === "admin" || role === "bendahara";
    case "anggota":
    case "bidang":
      return role === "admin";
  }
}

export function isAdmin(role: Role) {
  return role === "admin";
}

// Isi sebuah bidang (program, agenda, dokumen) hanya diubah Admin dan Ketua Bidang bidang itu.
export function canEditBidangContent(
  user: { role: Role; bidangId: string | null },
  bidangId: string
): boolean {
  if (user.role === "admin") return true;
  return user.role === "ketua_bidang" && user.bidangId === bidangId;
}

// Tanggal lahir anggota lain hanya terlihat oleh peran ini (anggota biasa tidak).
export function canSeeBirthInfo(role: Role): boolean {
  return role !== "anggota";
}

// Peran yang wajib punya bidang.
export function roleNeedsBidang(role: Role): boolean {
  return role === "ketua_bidang" || role === "anggota";
}

// Ekspor Excel dan PDF keuangan: hanya Admin dan Bendahara.
export function canExportFinance(role: Role): boolean {
  return role === "admin" || role === "bendahara";
}

export function canEditProgram(user: { role: Role; bidangId: string | null }, program: { bidangId: string | null }) {
  if (program.bidangId === null) return PENUH_ROLES.includes(user.role);
  return canEditBidangContent(user, program.bidangId);
}
