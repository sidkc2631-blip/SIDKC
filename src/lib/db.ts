// =============================================================
// LAPISAN DATA: satu-satunya tempat yang tahu nama tabel dan kolom Supabase.
// Halaman aplikasi hanya memakai tipe di types.ts melalui useApp().
// Bila suatu hari pindah dari Supabase, cukup ganti file ini (dan AppProvider).
// =============================================================
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Agenda,
  Announcement,
  AppData,
  ArchiveDoc,
  Bidang,
  BidangDoc,
  ChangeLog,
  DocCategory,
  Letter,
  Material,
  Member,
  Piket,
  ProgramItem,
  StoredFile,
  TemplateItem,
  Transaction,
} from "./types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export type TableKey =
  | "bidang"
  | "members"
  | "profile"
  | "announcements"
  | "piket"
  | "programs"
  | "agendas"
  | "docCategories"
  | "bidangDocs"
  | "transactions"
  | "materials"
  | "templates"
  | "archives"
  | "letters"
  | "logs";

export const ALL_TABLES: TableKey[] = [
  "bidang",
  "members",
  "profile",
  "announcements",
  "piket",
  "programs",
  "agendas",
  "docCategories",
  "bidangDocs",
  "transactions",
  "materials",
  "templates",
  "archives",
  "letters",
  "logs",
];

export const emptyData = (): AppData => ({
  bidang: [],
  members: [],
  announcements: [],
  piket: {},
  vision: "",
  missions: [],
  programs: [],
  transactions: [],
  materials: [],
  templates: [],
  archives: [],
  letters: [],
  agendas: [],
  docCategories: [],
  bidangDocs: [],
  logs: [],
});

// Supabase membatasi 1000 baris per permintaan, jadi diambil bertahap.
async function fetchAll(
  supabase: SupabaseClient,
  table: string,
  order: { column: string; ascending: boolean }
): Promise<Row[]> {
  const out: Row[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .order(order.column, { ascending: order.ascending })
      .order("id", { ascending: true })
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if (!data || data.length < page) break;
  }
  return out;
}

const files = (value: unknown): StoredFile[] => (Array.isArray(value) ? (value as StoredFile[]) : []);
const file = (value: unknown): StoredFile | null =>
  value && typeof value === "object" ? (value as StoredFile) : null;
const text = (value: unknown) => (typeof value === "string" ? value : "");

const toBidang = (r: Row): Bidang => ({ id: r.id, name: r.name, color: r.color });

const toMember = (r: Row): Member => ({
  id: r.id,
  name: r.name,
  birthPlace: text(r.birth_place),
  birthDate: text(r.birth_date),
  rank: text(r.rank),
  nta: text(r.nta),
  memberStatus: text(r.member_status),
  role: r.role,
  bidangId: r.bidang_id ?? null,
  email: text(r.email),
  photo: r.photo ?? null,
});

const toProgram = (r: Row): ProgramItem => ({
  id: r.id,
  bidangId: r.bidang_id ?? null,
  tahun: r.tahun,
  status: r.status,
  links: r.links ?? [],
  type: r.type,
  name: r.name,
  description: text(r.description),
  penanggungJawab: text(r.penanggung_jawab),
  totalAnggaran: Number(r.total_anggaran ?? 0),
  report: r.report
    ? { text: text(r.report.text), files: files(r.report.files), updatedAt: text(r.report.updatedAt) }
    : null,
  createdAt: r.created_at,
});

const toAgenda = (r: Row): Agenda => ({
  id: r.id,
  bidangId: r.bidang_id ?? null,
  title: text(r.title),
  date: text(r.date),
  startTime: text(r.start_time),
  endTime: text(r.end_time),
  place: text(r.place),
  notes: text(r.notes),
  status: r.status,
  files: files(r.files),
  delegateIds: r.delegate_ids ?? [],
  delegateNames: r.delegate_names ?? [],
  createdAt: r.created_at,
});

const toLetter = (r: Row): Letter => ({
  id: r.id,
  kind: r.kind,
  number: r.number,
  date: r.date,
  receivedDate: r.received_date ?? undefined,
  party: text(r.party),
  subject: text(r.subject),
  file: file(r.file),
  createdAt: r.created_at,
});

type Loader = (supabase: SupabaseClient) => Promise<Partial<AppData>>;

const LOADERS: Record<TableKey, Loader> = {
  bidang: async (s) => ({
    bidang: (await fetchAll(s, "bidang", { column: "created_at", ascending: true })).map(toBidang),
  }),
  members: async (s) => ({
    members: (await fetchAll(s, "member_directory", { column: "created_at", ascending: true })).map(toMember),
  }),
  profile: async (s) => {
    const { data, error } = await s.from("org_profile").select("*").eq("id", 1).maybeSingle();
    if (error) throw new Error(error.message);
    return { vision: text(data?.vision), missions: data?.missions ?? [] };
  },
  announcements: async (s) => ({
    announcements: (await fetchAll(s, "announcements", { column: "date", ascending: false })).map(
      (r): Announcement => ({ id: r.id, title: r.title, body: text(r.body), date: r.date })
    ),
  }),
  piket: async (s) => {
    const { data, error } = await s.from("piket").select("member_id, day");
    if (error) throw new Error(error.message);
    const piket: Piket = { "0": [], "1": [], "2": [], "3": [], "4": [], "5": [], "6": [] };
    for (const row of data ?? []) piket[String(row.day)].push(row.member_id);
    return { piket };
  },
  programs: async (s) => ({
    programs: (await fetchAll(s, "programs", { column: "created_at", ascending: true })).map(toProgram),
  }),
  agendas: async (s) => ({
    agendas: (await fetchAll(s, "agendas", { column: "created_at", ascending: false })).map(toAgenda),
  }),
  docCategories: async (s) => ({
    docCategories: (await fetchAll(s, "doc_categories", { column: "name", ascending: true })).map(
      (r): DocCategory => ({ id: r.id, bidangId: r.bidang_id, name: r.name })
    ),
  }),
  bidangDocs: async (s) => ({
    bidangDocs: (await fetchAll(s, "bidang_docs", { column: "date", ascending: false })).map(
      (r): BidangDoc => ({
        id: r.id,
        bidangId: r.bidang_id,
        categoryId: r.category_id,
        title: r.title,
        description: text(r.description),
        date: r.date,
        files: files(r.files),
        link: text(r.link),
        createdAt: r.created_at,
      })
    ),
  }),
  transactions: async (s) => ({
    transactions: (await fetchAll(s, "transactions", { column: "date", ascending: true })).map(
      (r): Transaction => ({
        id: r.id,
        date: r.date,
        type: r.type,
        amount: Number(r.amount),
        category: text(r.category),
        description: text(r.description),
        receipts: files(r.receipts),
        createdAt: r.created_at,
      })
    ),
  }),
  materials: async (s) => ({
    materials: (await fetchAll(s, "materials", { column: "created_at", ascending: false })).map(
      (r): Material => ({
        id: r.id,
        title: r.title,
        description: text(r.description),
        files: files(r.files),
        link: text(r.link),
        createdAt: r.created_at,
      })
    ),
  }),
  templates: async (s) => ({
    templates: (await fetchAll(s, "templates", { column: "created_at", ascending: false })).map(
      (r): TemplateItem => ({
        id: r.id,
        category: r.category,
        name: r.name,
        description: text(r.description),
        file: file(r.file),
        createdAt: r.created_at,
      })
    ),
  }),
  archives: async (s) => ({
    archives: (await fetchAll(s, "archives", { column: "date", ascending: false })).map(
      (r): ArchiveDoc => ({
        id: r.id,
        kind: r.kind,
        number: text(r.number),
        date: r.date,
        subject: text(r.subject),
        file: file(r.file),
        createdAt: r.created_at,
      })
    ),
  }),
  letters: async (s) => ({
    letters: (await fetchAll(s, "letters", { column: "date", ascending: false })).map(toLetter),
  }),
  logs: async (s) => ({
    logs: (await fetchAll(s, "change_logs", { column: "at", ascending: false })).map(
      (r): ChangeLog => ({ id: r.id, at: r.at, actor: r.actor, area: r.area, action: r.action, detail: text(r.detail) })
    ),
  }),
};

export async function loadTables(supabase: SupabaseClient, keys: TableKey[]): Promise<Partial<AppData>> {
  const parts = await Promise.all(keys.map((key) => LOADERS[key](supabase)));
  return Object.assign({}, ...parts);
}

// Menerjemahkan galat database ke bahasa yang mudah dipahami pengguna.
export function friendlyError(error: { message?: string; code?: string } | null | undefined): string {
  if (!error) return "";
  const message = error.message ?? "";
  if (error.code === "42501" || /row-level security/i.test(message)) {
    return "Anda tidak berhak melakukan perubahan ini.";
  }
  if (error.code === "23505") {
    if (/satu_ketua_per_bidang/.test(message))
      return "Bidang ini sudah punya Ketua Bidang. Ubah dulu perannya menjadi Anggota.";
    if (/bidang_name_unik/.test(message)) return "Nama bidang sudah ada.";
    if (/doc_categories_unik/.test(message)) return "Nama kategori sudah ada di bidang ini.";
    if (/letters_kind_number_key/.test(message)) return "Nomor surat ini sudah tercatat.";
    return "Data yang sama sudah ada.";
  }
  if (error.code === "23514") {
    if (/agenda_minimal_satu/.test(message)) return "Isi minimal satu kolom agenda.";
    if (/butuh_isi/.test(message)) return "Tambahkan minimal satu file atau satu tautan.";
    return "Isian tidak memenuhi aturan.";
  }
  if (error.code === "23503") return "Data ini masih dipakai di bagian lain.";
  if (error.code === "P0001") return message; // pesan buatan sendiri dari trigger (sudah berbahasa Indonesia)
  if (/Failed to fetch|NetworkError/i.test(message)) return "Tidak dapat terhubung ke server. Periksa koneksi internet.";
  return message || "Terjadi kesalahan.";
}
