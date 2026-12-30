"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isConfigured } from "../lib/config";
import { ALL_TABLES, emptyData, friendlyError, loadTables, type TableKey } from "../lib/db";
import { openStoredFile } from "../lib/files";
import { getSupabase } from "../lib/supabase/browser";
import type {
  Agenda,
  AgendaStatus,
  Announcement,
  AppData,
  ArchiveKind,
  Bidang,
  BidangDoc,
  LetterKind,
  Member,
  Piket,
  ProgramStatus,
  ProgramType,
  Role,
  StoredFile,
  TemplateCategory,
  TransactionType,
} from "../lib/types";

export type ToastTone = "ok" | "error" | "info";

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export interface NewMemberInput {
  name: string;
  birthPlace: string;
  birthDate: string;
  rank: string;
  nta: string;
  memberStatus: string;
  role: Role;
  bidangId: string | null;
  email: string;
  password: string;
  photo: string | null;
}

export interface ProgramInput {
  bidangId: string | null;
  tahun: number;
  status: ProgramStatus;
  links: string[];
  type: ProgramType;
  name: string;
  description: string;
  penanggungJawab: string;
  totalAnggaran: number;
}

export interface TransactionInput {
  date: string;
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  receipts: StoredFile[];
}

export interface MaterialInput {
  title: string;
  description: string;
  files: StoredFile[];
  link: string;
}

export interface TemplateInput {
  category: TemplateCategory;
  name: string;
  description: string;
  file: StoredFile | null;
}

export interface LetterInput {
  kind: LetterKind;
  date: string;
  receivedDate?: string;
  party: string;
  subject: string;
  file: StoredFile | null;
  number?: string; // khusus surat masuk
}

export interface ArchiveInput {
  kind: ArchiveKind;
  number: string;
  date: string;
  subject: string;
  file: StoredFile | null;
}

export interface AgendaInput {
  bidangId: string | null;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  place: string;
  notes: string;
  status: AgendaStatus;
  files: StoredFile[];
  delegateIds: string[];
  delegateNames: string[];
}

export interface BidangDocInput {
  bidangId: string;
  categoryId: string;
  title: string;
  description: string;
  date: string;
  files: StoredFile[];
  link: string;
}

type Ok = Promise<boolean>;

interface AppContextValue {
  loaded: boolean;
  configured: boolean;
  data: AppData;
  currentUser: Member | null;
  accountMissing: boolean;
  bidangName: (id: string | null | undefined) => string;
  bidangById: (id: string | null | undefined) => Bidang | undefined;
  notify: (message: string, tone?: ToastTone) => void;
  openFile: (file: StoredFile) => void;
  reload: (keys?: TableKey[]) => Promise<void>;

  login: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;

  saveAnnouncement: (input: Omit<Announcement, "id">, id?: string) => Ok;
  deleteAnnouncement: (id: string) => Ok;
  setPiket: (piket: Piket) => Ok;
  saveVision: (vision: string, missions: string[]) => Ok;

  addBidang: (name: string, color: string) => Ok;
  updateBidang: (id: string, name: string, color: string) => Ok;
  deleteBidang: (id: string) => Ok;

  saveAgenda: (input: AgendaInput, id?: string) => Ok;
  deleteAgenda: (id: string) => Ok;

  addDocCategory: (bidangId: string, name: string) => Ok;
  renameDocCategory: (id: string, name: string) => Ok;
  deleteDocCategory: (id: string) => Ok;
  saveBidangDoc: (input: BidangDocInput, id?: string) => Ok;
  deleteBidangDoc: (id: string) => Ok;

  // Akun dan sandi: hanya Admin, lewat server (route /api/admin).
  createMember: (input: NewMemberInput) => Ok;
  updateMember: (id: string, input: Partial<Member>) => Ok;
  deleteMember: (id: string) => Ok;
  setMemberRole: (id: string, role: Role, bidangId: string | null) => Ok;
  changeMemberEmail: (id: string, email: string) => Ok;
  resetPassword: (id: string, password?: string) => Promise<string | null>; // sandi baru, tampil sekali

  saveProgram: (input: ProgramInput, id?: string) => Ok;
  deleteProgram: (id: string) => Ok;
  saveReport: (programId: string, report: { text: string; files: StoredFile[] }) => Ok;
  setProgramStatus: (id: string, status: ProgramStatus) => Ok;

  saveTransaction: (input: TransactionInput, id?: string) => Ok;
  deleteTransaction: (id: string) => Ok;

  saveMaterial: (input: MaterialInput, id?: string) => Ok;
  deleteMaterial: (id: string) => Ok;

  saveTemplate: (input: TemplateInput, id?: string) => Ok;
  deleteTemplate: (id: string) => Ok;

  saveArchive: (input: ArchiveInput, id?: string) => Ok;
  deleteArchive: (id: string) => Ok;

  previewLetterNumber: (kind: "keluar" | "nota", date: string) => Promise<string>;
  addLetter: (input: LetterInput) => Ok;
  updateLetter: (
    id: string,
    input: { date: string; receivedDate?: string; party: string; subject: string; file: StoredFile | null }
  ) => Ok;
  deleteLetter: (id: string) => Ok;
}

const AppContext = createContext<AppContextValue | null>(null);

const emptyToNull = (value: string) => (value && value.trim() ? value : null);

async function callApi(url: string, method: string, body?: unknown) {
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => ({}));
    return { ok: response.ok, json } as { ok: boolean; json: Record<string, unknown> };
  } catch {
    return { ok: false, json: { error: "Tidak dapat terhubung ke server. Periksa koneksi internet." } };
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => emptyData());
  const [userId, setUserId] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [accountMissing, setAccountMissing] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastLoad = useRef(0);

  const notify = useCallback((message: string, tone: ToastTone = "ok") => {
    const id = Date.now();
    setToast({ id, message, tone });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4200);
  }, []);

  const currentUser = useMemo(
    () => data.members.find((member) => member.id === userId) ?? null,
    [data.members, userId]
  );

  // ---- Memuat data ----
  const reload = useCallback(
    async (keys: TableKey[] = ALL_TABLES) => {
      if (!isConfigured) return;
      try {
        const part = await loadTables(getSupabase(), keys);
        setData((previous) => ({ ...previous, ...part }));
        lastLoad.current = Date.now();
      } catch (error) {
        notify(friendlyError(error as Error), "error");
      }
    },
    [notify]
  );

  // ---- Sesi login ----
  useEffect(() => {
    if (!isConfigured) {
      setLoaded(true);
      return;
    }
    const supabase = getSupabase();
    let cancelled = false;

    const start = async (id: string | null) => {
      if (cancelled) return;
      setUserId(id);
      if (!id) {
        setData(emptyData());
        setAccountMissing(false);
        setLoaded(true);
        return;
      }
      try {
        const part = await loadTables(supabase, ALL_TABLES);
        if (cancelled) return;
        setData({ ...emptyData(), ...part });
        lastLoad.current = Date.now();
        const exists = (part.members ?? []).some((member) => member.id === id);
        setAccountMissing(!exists);
      } catch (error) {
        notify(friendlyError(error as Error), "error");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    };

    supabase.auth.getSession().then(({ data: session }) => start(session.session?.user.id ?? null));
    // Jangan memanggil Supabase langsung di dalam callback ini (bisa saling mengunci); tunda sebentar.
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        const id = session?.user.id ?? null;
        setTimeout(() => start(id), 0);
      }
    });
    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, [notify]);

  // Segarkan data saat jendela kembali dibuka (agar perubahan orang lain ikut terlihat).
  useEffect(() => {
    const onFocus = () => {
      if (userId && Date.now() - lastLoad.current > 30000) reload();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [userId, reload]);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    []
  );

  const isAdminUser = currentUser?.role === "admin";

  // Menjalankan satu perubahan ke database; galat ditampilkan, lalu data terkait dimuat ulang.
  const run = async (
    action: () => PromiseLike<{ error: { message?: string; code?: string } | null }>,
    tables: TableKey[]
  ): Ok => {
    try {
      const { error } = await action();
      if (error) {
        notify(friendlyError(error), "error");
        await reload(tables); // pastikan tampilan sesuai kenyataan
        return false;
      }
    } catch (error) {
      notify(friendlyError(error as Error), "error");
      return false;
    }
    await reload(isAdminUser ? [...tables, "logs"] : tables);
    return true;
  };

  const sb = () => getSupabase();

  const bidangById = (id: string | null | undefined) => data.bidang.find((bidang) => bidang.id === id);
  const bidangName = (id: string | null | undefined) => bidangById(id)?.name ?? "";
  const openFile = (file: StoredFile) => openStoredFile(file);

  // ---------------- Masuk / keluar ----------------
  const login = async (email: string, password: string) => {
    const { error } = await sb().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      if (/invalid login/i.test(error.message)) return "Email atau kata sandi salah.";
      return friendlyError(error);
    }
    return null;
  };

  const logout = async () => {
    await sb().auth.signOut();
  };

  // ---------------- Dashboard ----------------
  const saveAnnouncement = (input: Omit<Announcement, "id">, id?: string) => {
    const row = { title: input.title.trim(), body: input.body.trim(), date: input.date };
    return run(
      () => (id ? sb().from("announcements").update(row).eq("id", id) : sb().from("announcements").insert(row)),
      ["announcements"]
    );
  };
  const deleteAnnouncement = (id: string) =>
    run(() => sb().from("announcements").delete().eq("id", id), ["announcements"]);

  const setPiket = (piket: Piket) => run(() => sb().rpc("set_piket", { p_data: piket }), ["piket"]);

  const saveVision = (vision: string, missions: string[]) =>
    run(
      () =>
        sb()
          .from("org_profile")
          .update({ vision: vision.trim(), missions: missions.map((m) => m.trim()).filter(Boolean) })
          .eq("id", 1),
      ["profile"]
    );

  // ---------------- Bidang ----------------
  const addBidang = (name: string, color: string) =>
    run(() => sb().from("bidang").insert({ name: name.trim(), color }), ["bidang"]);
  const updateBidang = (id: string, name: string, color: string) =>
    run(() => sb().from("bidang").update({ name: name.trim(), color }).eq("id", id), ["bidang"]);
  const deleteBidang = (id: string) => run(() => sb().from("bidang").delete().eq("id", id), ["bidang", "docCategories"]);

  // ---------------- Agenda ----------------
  const saveAgenda = (input: AgendaInput, id?: string) => {
    const row = {
      bidang_id: input.bidangId,
      title: input.title.trim(),
      date: emptyToNull(input.date),
      start_time: input.startTime,
      end_time: input.endTime,
      place: input.place.trim(),
      notes: input.notes.trim(),
      status: input.status,
      files: input.files,
      delegate_ids: input.delegateIds,
      delegate_names: input.delegateNames.map((name) => name.trim()).filter(Boolean),
    };
    return run(() => (id ? sb().from("agendas").update(row).eq("id", id) : sb().from("agendas").insert(row)), ["agendas"]);
  };
  const deleteAgenda = (id: string) => run(() => sb().from("agendas").delete().eq("id", id), ["agendas"]);

  // ---------------- Dokumen bidang ----------------
  const addDocCategory = (bidangId: string, name: string) =>
    run(() => sb().from("doc_categories").insert({ bidang_id: bidangId, name: name.trim() }), ["docCategories"]);
  const renameDocCategory = (id: string, name: string) =>
    run(() => sb().from("doc_categories").update({ name: name.trim() }).eq("id", id), ["docCategories"]);
  const deleteDocCategory = (id: string) =>
    run(() => sb().from("doc_categories").delete().eq("id", id), ["docCategories"]);

  const saveBidangDoc = (input: BidangDocInput, id?: string) => {
    const row = {
      bidang_id: input.bidangId,
      category_id: input.categoryId,
      title: input.title.trim(),
      description: input.description.trim(),
      date: input.date,
      files: input.files,
      link: input.link.trim(),
    };
    return run(
      () => (id ? sb().from("bidang_docs").update(row).eq("id", id) : sb().from("bidang_docs").insert(row)),
      ["bidangDocs"]
    );
  };
  const deleteBidangDoc = (id: string) => run(() => sb().from("bidang_docs").delete().eq("id", id), ["bidangDocs"]);

  // ---------------- Anggota & akun ----------------
  const createMember = async (input: NewMemberInput) => {
    const result = await callApi("/api/admin/members", "POST", input);
    if (!result.ok) {
      notify(String(result.json.error ?? "Gagal membuat akun."), "error");
      return false;
    }
    await reload(["members", "logs"]);
    return true;
  };

  const updateMember = (id: string, input: Partial<Member>) => {
    const row: Record<string, unknown> = {};
    if (input.name !== undefined) row.name = input.name.trim();
    if (input.birthPlace !== undefined) row.birth_place = input.birthPlace.trim();
    if (input.birthDate !== undefined) row.birth_date = emptyToNull(input.birthDate);
    if (input.rank !== undefined) row.rank = input.rank.trim();
    if (input.nta !== undefined) row.nta = input.nta.trim();
    if (input.memberStatus !== undefined) row.member_status = input.memberStatus.trim();
    if (input.photo !== undefined) row.photo = input.photo;
    return run(() => sb().from("members").update(row).eq("id", id), ["members"]);
  };

  const deleteMember = async (id: string) => {
    const result = await callApi(`/api/admin/members/${id}`, "DELETE");
    if (!result.ok) {
      notify(String(result.json.error ?? "Gagal menghapus akun."), "error");
      return false;
    }
    await reload(["members", "piket", "logs"]);
    return true;
  };

  const setMemberRole = (id: string, role: Role, bidangId: string | null) => {
    const needsBidang = role === "ketua_bidang" || role === "anggota";
    if (needsBidang && !bidangId) {
      notify("Pilih bidang untuk peran ini.", "error");
      return Promise.resolve(false);
    }
    return run(
      () => sb().from("members").update({ role, bidang_id: needsBidang ? bidangId : null }).eq("id", id),
      ["members"]
    );
  };

  const changeMemberEmail = async (id: string, email: string) => {
    const result = await callApi(`/api/admin/members/${id}`, "PATCH", { email });
    if (!result.ok) {
      notify(String(result.json.error ?? "Gagal mengubah email."), "error");
      return false;
    }
    await reload(["members"]);
    return true;
  };

  const resetPassword = async (id: string, password?: string) => {
    const result = await callApi(`/api/admin/members/${id}/password`, "POST", { password });
    if (!result.ok) {
      notify(String(result.json.error ?? "Gagal mengatur ulang sandi."), "error");
      return null;
    }
    await reload(["logs"]);
    return String(result.json.password ?? "");
  };

  // ---------------- Program kerja ----------------
  const saveProgram = (input: ProgramInput, id?: string) => {
    const isTahunan = input.type === "tahunan";
    const row: Record<string, unknown> = {
      bidang_id: input.bidangId,
      tahun: input.tahun,
      status: input.status,
      links: input.links.map((link) => link.trim()).filter(Boolean),
      type: input.type,
      name: input.name.trim(),
      description: input.description.trim(),
      penanggung_jawab: isTahunan ? input.penanggungJawab.trim() : "",
      total_anggaran: isTahunan ? Math.max(0, Math.round(input.totalAnggaran || 0)) : 0,
    };
    if (!isTahunan) row.report = null;
    return run(() => (id ? sb().from("programs").update(row).eq("id", id) : sb().from("programs").insert(row)), ["programs"]);
  };
  const deleteProgram = (id: string) => run(() => sb().from("programs").delete().eq("id", id), ["programs"]);
  const saveReport = (programId: string, report: { text: string; files: StoredFile[] }) =>
    run(
      () =>
        sb()
          .from("programs")
          .update({ report: { text: report.text.trim(), files: report.files, updatedAt: new Date().toISOString() } })
          .eq("id", programId),
      ["programs"]
    );
  const setProgramStatus = (id: string, status: ProgramStatus) =>
    run(() => sb().from("programs").update({ status }).eq("id", id), ["programs"]);

  // ---------------- Keuangan ----------------
  const saveTransaction = (input: TransactionInput, id?: string) => {
    const row = {
      date: input.date,
      type: input.type,
      amount: Math.max(0, Math.round(input.amount || 0)),
      category: input.category.trim(),
      description: input.description.trim(),
      receipts: input.receipts,
    };
    return run(
      () => (id ? sb().from("transactions").update(row).eq("id", id) : sb().from("transactions").insert(row)),
      ["transactions"]
    );
  };
  const deleteTransaction = (id: string) => run(() => sb().from("transactions").delete().eq("id", id), ["transactions"]);

  // ---------------- Materi ----------------
  const saveMaterial = (input: MaterialInput, id?: string) => {
    const row = { title: input.title.trim(), description: input.description.trim(), files: input.files, link: input.link.trim() };
    return run(() => (id ? sb().from("materials").update(row).eq("id", id) : sb().from("materials").insert(row)), ["materials"]);
  };
  const deleteMaterial = (id: string) => run(() => sb().from("materials").delete().eq("id", id), ["materials"]);

  // ---------------- Surat & template ----------------
  const saveTemplate = (input: TemplateInput, id?: string) => {
    const row = { category: input.category, name: input.name.trim(), description: input.description.trim(), file: input.file };
    return run(() => (id ? sb().from("templates").update(row).eq("id", id) : sb().from("templates").insert(row)), ["templates"]);
  };
  const deleteTemplate = (id: string) => run(() => sb().from("templates").delete().eq("id", id), ["templates"]);

  const saveArchive = (input: ArchiveInput, id?: string) => {
    const row = { kind: input.kind, number: input.number.trim(), date: input.date, subject: input.subject.trim(), file: input.file };
    return run(() => (id ? sb().from("archives").update(row).eq("id", id) : sb().from("archives").insert(row)), ["archives"]);
  };
  const deleteArchive = (id: string) => run(() => sb().from("archives").delete().eq("id", id), ["archives"]);

  const previewLetterNumber = useCallback(async (kind: "keluar" | "nota", date: string) => {
    const { data: number, error } = await getSupabase().rpc("preview_letter_number", { p_kind: kind, p_date: date });
    if (error) return "";
    return String(number ?? "");
  }, []);

  const addLetter = (input: LetterInput) =>
    run(
      () =>
        sb().rpc("add_letter", {
          p_kind: input.kind,
          p_date: input.date,
          p_received_date: emptyToNull(input.receivedDate ?? ""),
          p_party: input.party,
          p_subject: input.subject,
          p_file: input.file,
          p_number: input.number ?? "",
        }),
      ["letters"]
    );

  const updateLetter: AppContextValue["updateLetter"] = (id, input) =>
    run(
      () =>
        sb()
          .from("letters")
          .update({
            date: input.date,
            received_date: emptyToNull(input.receivedDate ?? ""),
            party: input.party.trim(),
            subject: input.subject.trim(),
            file: input.file,
          })
          .eq("id", id),
      ["letters"]
    );

  const deleteLetter = (id: string) => run(() => sb().from("letters").delete().eq("id", id), ["letters"]);

  const value: AppContextValue = {
    loaded,
    configured: isConfigured,
    data,
    currentUser,
    accountMissing,
    bidangName,
    bidangById,
    notify,
    openFile,
    reload,
    login,
    logout,
    saveAnnouncement,
    deleteAnnouncement,
    setPiket,
    saveVision,
    addBidang,
    updateBidang,
    deleteBidang,
    saveAgenda,
    deleteAgenda,
    addDocCategory,
    renameDocCategory,
    deleteDocCategory,
    saveBidangDoc,
    deleteBidangDoc,
    createMember,
    updateMember,
    deleteMember,
    setMemberRole,
    changeMemberEmail,
    resetPassword,
    saveProgram,
    deleteProgram,
    saveReport,
    setProgramStatus,
    saveTransaction,
    deleteTransaction,
    saveMaterial,
    deleteMaterial,
    saveTemplate,
    deleteTemplate,
    saveArchive,
    deleteArchive,
    previewLetterNumber,
    addLetter,
    updateLetter,
    deleteLetter,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast ? (
        <div className={`toast toast-${toast.tone}`} role="status" key={toast.id}>
          <ToastIcon tone={toast.tone} />
          <span>{toast.message}</span>
        </div>
      ) : null}
    </AppContext.Provider>
  );
}

function ToastIcon({ tone }: { tone: ToastTone }) {
  const path =
    tone === "ok"
      ? "M20 6 9 17l-5-5"
      : tone === "error"
        ? "M18 6 6 18M6 6l12 12"
        : "M12 16v-4M12 8h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z";
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp harus dipakai di dalam AppProvider");
  return context;
}
