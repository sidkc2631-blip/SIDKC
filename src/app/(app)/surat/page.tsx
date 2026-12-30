"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "../../../components/AppProvider";
import {
  ConfirmModal,
  EmptyState,
  FileTile,
  Icon,
  type IconName,
} from "../../../components/ui";
import { formatBytes, formatDate, todayISO } from "../../../lib/config";
import { exportLettersExcel } from "../../../lib/exportLetters";
import { canEdit, canView } from "../../../lib/permissions";
import type {
  ArchiveDoc,
  ArchiveKind,
  Letter,
  LetterKind,
  TemplateCategory,
  TemplateItem,
} from "../../../lib/types";
import { ArchiveModal } from "./ArchiveModal";
import { LetterModal, TemplateModal } from "./SuratModals";
import { ArchiveTable, LetterTable } from "./SuratTables";

type TabKey = "templates" | "proposal" | "lpj" | "masuk" | "keluar" | "nota";

const TAB_ICON: Record<TabKey, IconName> = {
  templates: "layers",
  proposal: "file",
  lpj: "clipboard",
  masuk: "inbox",
  keluar: "send",
  nota: "mail",
};

const TEMPLATE_SECTIONS: { key: TemplateCategory; title: string; sub: string; icon: IconName }[] = [
  {
    key: "Surat",
    title: "Template Surat",
    sub: "Format surat resmi untuk surat keluar organisasi.",
    icon: "send",
  },
  {
    key: "Proposal",
    title: "Template Proposal",
    sub: "Template proposal kegiatan dan sponsorship.",
    icon: "file",
  },
  {
    key: "LPJ",
    title: "Template LPJ",
    sub: "Template Laporan Pertanggungjawaban.",
    icon: "clipboard",
  },
  {
    key: "Nota Dinas",
    title: "Template Nota Dinas",
    sub: "Format nota dinas untuk komunikasi internal.",
    icon: "mail",
  },
];

const LETTER_META: Record<
  LetterKind,
  { title: string; sub: string; add: string; icon: IconName }
> = {
  masuk: {
    title: "Arsip Surat Masuk",
    sub: "Surat yang diterima organisasi: nomor, tanggal, pengirim, perihal, dan file scan.",
    add: "Catat Surat Masuk",
    icon: "inbox",
  },
  keluar: {
    title: "Arsip Surat Keluar",
    sub: "Surat yang dikirim organisasi. Nomor surat dibuat otomatis.",
    add: "Buat Surat Keluar",
    icon: "send",
  },
  nota: {
    title: "Arsip Nota Dinas",
    sub: "Nota dinas internal organisasi. Nomor dibuat otomatis.",
    add: "Buat Nota Dinas",
    icon: "mail",
  },
};

const ARCHIVE_META: Record<ArchiveKind, { title: string; sub: string; add: string; icon: IconName }> = {
  proposal: {
    title: "Arsip Proposal",
    sub: "Arsip proposal organisasi: nomor, tanggal, perihal, dan file dokumen. Template ada di tab Template.",
    add: "Catat Proposal",
    icon: "file",
  },
  lpj: {
    title: "Arsip LPJ",
    sub: "Arsip Laporan Pertanggungjawaban: nomor, tanggal, perihal, dan file dokumen. Template ada di tab Template.",
    add: "Catat LPJ",
    icon: "clipboard",
  },
};

export default function SuratPage() {
  const {
    data,
    currentUser,
    deleteTemplate,
    deleteLetter,
    deleteArchive,
    notify,
    openFile,
    previewLetterNumber,
    data: appData,
  } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("templates");
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [nextNumber, setNextNumber] = useState("");
  const [templateEditor, setTemplateEditor] = useState<{
    item: TemplateItem | null;
    category: TemplateCategory;
  } | null>(null);
  const [letterEditor, setLetterEditor] = useState<{
    item: Letter | null;
    kind: LetterKind;
  } | null>(null);
  const [archiveEditor, setArchiveEditor] = useState<{
    item: ArchiveDoc | null;
    kind: ArchiveKind;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "template" | "letter" | "archive";
    id: string;
    label: string;
  } | null>(null);

  const allowed = currentUser ? canView(currentUser.role, "surat") : false;

  useEffect(() => {
    if (currentUser && !canView(currentUser.role, "surat")) {
      router.replace("/dashboard");
    }
  }, [currentUser, router]);

  // Pratinjau nomor berikutnya (dihitung database, bukan di browser).
  useEffect(() => {
    if (tab !== "keluar" && tab !== "nota") return;
    let cancelled = false;
    previewLetterNumber(tab, todayISO()).then((number) => {
      if (!cancelled) setNextNumber(number);
    });
    return () => {
      cancelled = true;
    };
  }, [tab, appData.letters, previewLetterNumber]);

  useEffect(() => {
    setSearch("");
    setYearFilter("all");
    setMonthFilter("all");
  }, [tab]);

  if (!currentUser || !allowed) return null;

  const canEditSurat = canEdit(currentUser.role, "surat");

  const sortByDateDesc = <T extends { date: string; createdAt: string }>(rows: T[]) =>
    [...rows].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    );

  const keyword = search.trim().toLowerCase();
  const matches = (row: { date: string; number: string; subject: string; party?: string; file: { name: string } | null }) =>
    (yearFilter === "all" || row.date.startsWith(yearFilter)) &&
    (monthFilter === "all" || row.date.slice(5, 7) === monthFilter) &&
    (!keyword || [row.number, row.subject, row.party ?? "", row.file?.name ?? ""].join(" ").toLowerCase().includes(keyword));

  const lettersByKind: Record<LetterKind, Letter[]> = {
    masuk: sortByDateDesc(data.letters.filter((letter) => letter.kind === "masuk")),
    keluar: sortByDateDesc(data.letters.filter((letter) => letter.kind === "keluar")),
    nota: sortByDateDesc(data.letters.filter((letter) => letter.kind === "nota")),
  };

  const archivesByKind: Record<ArchiveKind, ArchiveDoc[]> = {
    proposal: sortByDateDesc(data.archives.filter((doc) => doc.kind === "proposal")),
    lpj: sortByDateDesc(data.archives.filter((doc) => doc.kind === "lpj")),
  };

  const rowsForTab =
    tab === "proposal" || tab === "lpj" ? archivesByKind[tab] : tab === "templates" ? [] : lettersByKind[tab];
  const yearsForTab = Array.from(new Set(rowsForTab.map((row) => row.date.slice(0, 4)))).sort().reverse();
  const MONTH_NAMES = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const filteredLetters = (kind: LetterKind) => lettersByKind[kind].filter(matches);
  const filteredArchives = (kind: ArchiveKind) => archivesByKind[kind].filter((row) => matches({ ...row, party: "" }));
  const periodText =
    `${monthFilter !== "all" ? MONTH_NAMES[Number(monthFilter) - 1] + " " : ""}${yearFilter !== "all" ? yearFilter : monthFilter !== "all" ? "" : "Semua waktu"}`.trim();

  const tabs: { key: TabKey; label: string; count: number }[] = [
    { key: "templates", label: "Template", count: data.templates.length },
    { key: "proposal", label: "Proposal", count: archivesByKind.proposal.length },
    { key: "lpj", label: "LPJ", count: archivesByKind.lpj.length },
    { key: "masuk", label: "Surat Masuk", count: lettersByKind.masuk.length },
    { key: "keluar", label: "Surat Keluar", count: lettersByKind.keluar.length },
    { key: "nota", label: "Nota Dinas", count: lettersByKind.nota.length },
  ];

  const addLabel =
    tab === "templates"
      ? "Tambah Template"
      : tab === "proposal" || tab === "lpj"
        ? ARCHIVE_META[tab].add
        : LETTER_META[tab].add;

  const openNew = () => {
    if (tab === "templates") {
      setTemplateEditor({ item: null, category: "Surat" });
    } else if (tab === "proposal" || tab === "lpj") {
      setArchiveEditor({ item: null, kind: tab });
    } else {
      setLetterEditor({ item: null, kind: tab });
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Surat &amp; Template</h1>
          <p>
            Template surat, proposal, LPJ, dan nota dinas; arsip proposal dan LPJ; serta arsip
            surat masuk, surat keluar, dan nota dinas. Menu ini hanya tampil untuk Admin, Ketua,
            Wakil Ketua, dan Sekretaris.
          </p>
        </div>
        <div className="page-actions">
          {canEditSurat ? (
            <button type="button" className="btn btn-primary" onClick={openNew}>
              <Icon name="plus" size={16} />
              {addLabel}
            </button>
          ) : null}
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Bagian surat dan template">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={`tab ${tab === item.key ? "active" : ""}`}
            onClick={() => setTab(item.key)}
          >
            <Icon name={TAB_ICON[item.key]} size={16} />
            {item.label}
            <span className="tab-count">{item.count}</span>
          </button>
        ))}
      </div>

      {tab !== "templates" ? (
        <div className="table-toolbar" style={{ marginBottom: 14, flexWrap: "wrap" }}>
          <div className="search-box">
            <Icon name="search" size={16} />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nomor, perihal, pihak, atau nama file..." aria-label="Cari" />
          </div>
          <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)} aria-label="Filter tahun" className="account-select" style={{ maxWidth: 130 }}>
            <option value="all">Semua tahun</option>
            {yearsForTab.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <select value={monthFilter} onChange={(event) => setMonthFilter(event.target.value)} aria-label="Filter bulan" className="account-select" style={{ maxWidth: 150 }}>
            <option value="all">Semua bulan</option>
            {MONTH_NAMES.map((name, index) => (
              <option key={name} value={String(index + 1).padStart(2, "0")}>
                {name}
              </option>
            ))}
          </select>
          {tab === "masuk" || tab === "keluar" || tab === "nota" ? (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => exportLettersExcel(tab, filteredLetters(tab), periodText).catch(() => notify("Ekspor gagal.", "error"))}
            >
              <Icon name="download" size={14} />
              Rekap Excel
            </button>
          ) : null}
        </div>
      ) : null}

      {tab === "templates" ? (
        <div className="tpl-grid">
          {TEMPLATE_SECTIONS.map((section) => {
            const items = data.templates
              .filter((template) => template.category === section.key)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            return (
              <section className="card" key={section.key}>
                <div className="card-head">
                  <div className="card-title">
                    <span className="title-icon">
                      <Icon name={section.icon} size={17} />
                    </span>
                    <div>
                      <h2>{section.title}</h2>
                      <div className="card-sub">{section.sub}</div>
                    </div>
                  </div>
                  {canEditSurat ? (
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => setTemplateEditor({ item: null, category: section.key })}
                    >
                      <Icon name="plus" size={14} />
                      Tambah
                    </button>
                  ) : null}
                </div>

                {items.length === 0 ? (
                  <div className="small-empty">Belum ada {section.title.toLowerCase()}.</div>
                ) : (
                  <div className="tpl-list">
                    {items.map((item) => (
                      <article className="tpl-item" key={item.id}>
                        <FileTile name={item.file?.name ?? "template"} />
                        <div className="tpl-info">
                          <h4>{item.name}</h4>
                          {item.description ? <p>{item.description}</p> : null}
                          <div className="tpl-meta">
                            <span>Ditambahkan {formatDate(item.createdAt, "short")}</span>
                            {item.file ? <span>{formatBytes(item.file.size)}</span> : null}
                          </div>
                          <div className="tpl-actions">
                            <button
                              type="button"
                              className="btn btn-soft btn-sm"
                              onClick={() => {
                                if (item.file) {
                                  openFile(item.file);
                                } else {
                                  notify("Template ini belum memiliki file.", "info");
                                }
                              }}
                            >
                              <Icon name="download" size={14} />
                              Unduh
                            </button>
                            {canEditSurat ? (
                              <>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  title="Ubah template"
                                  aria-label={`Ubah template ${item.name}`}
                                  onClick={() =>
                                    setTemplateEditor({ item, category: item.category })
                                  }
                                >
                                  <Icon name="edit" size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn danger"
                                  title="Hapus template"
                                  aria-label={`Hapus template ${item.name}`}
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: "template",
                                      id: item.id,
                                      label: item.name,
                                    })
                                  }
                                >
                                  <Icon name="trash" size={15} />
                                </button>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : tab === "proposal" || tab === "lpj" ? (
        <section className="card">
          <div className="card-head">
            <div className="card-title">
              <span className="title-icon">
                <Icon name={ARCHIVE_META[tab].icon} size={17} />
              </span>
              <div>
                <h2>{ARCHIVE_META[tab].title}</h2>
                <div className="card-sub">{ARCHIVE_META[tab].sub}</div>
              </div>
            </div>
          </div>

          {filteredArchives(tab).length === 0 ? (
            <EmptyState
              icon={ARCHIVE_META[tab].icon}
              title={`Belum ada arsip ${tab === "proposal" ? "proposal" : "LPJ"}`}
              text={ARCHIVE_META[tab].sub}
            >
              {canEditSurat ? (
                <button type="button" className="btn btn-primary" onClick={openNew}>
                  <Icon name="plus" size={15} />
                  {ARCHIVE_META[tab].add}
                </button>
              ) : null}
            </EmptyState>
          ) : (
            <ArchiveTable
              rows={filteredArchives(tab)}
              canEdit={canEditSurat}
              onOpenFile={openFile}
              onEdit={(doc) => setArchiveEditor({ item: doc, kind: tab })}
              onDelete={(doc) =>
                setDeleteTarget({
                  type: "archive",
                  id: doc.id,
                  label: `${doc.number} — ${doc.subject}`,
                })
              }
            />
          )}
        </section>
      ) : (
        <section className="card">
          <div className="card-head">
            <div className="card-title">
              <span className="title-icon">
                <Icon name={LETTER_META[tab].icon} size={17} />
              </span>
              <div>
                <h2>{LETTER_META[tab].title}</h2>
                <div className="card-sub">{LETTER_META[tab].sub}</div>
              </div>
            </div>
          </div>

          {tab !== "masuk" ? (
            <div className="notice info">
              <Icon name="refresh" size={16} />
              <span>
                Nomor dibuat otomatis oleh database, mulai 001 lagi setiap tahun, dan nomor yang sudah dihapus tidak dipakai ulang.
                Nomor berikutnya: <strong>{nextNumber || "…"}</strong>.
              </span>
            </div>
          ) : null}

          {filteredLetters(tab).length === 0 ? (
            <EmptyState
              icon={LETTER_META[tab].icon}
              title={`Belum ada ${LETTER_META[tab].title.toLowerCase()}`}
              text={LETTER_META[tab].sub}
            >
              {canEditSurat ? (
                <button type="button" className="btn btn-primary" onClick={openNew}>
                  <Icon name="plus" size={15} />
                  {LETTER_META[tab].add}
                </button>
              ) : null}
            </EmptyState>
          ) : (
            <LetterTable
              kind={tab}
              rows={filteredLetters(tab)}
              canEdit={canEditSurat}
              onOpenFile={openFile}
              onEdit={(letter) => setLetterEditor({ item: letter, kind: tab })}
              onDelete={(letter) =>
                setDeleteTarget({
                  type: "letter",
                  id: letter.id,
                  label: `${letter.number} — ${letter.subject}`,
                })
              }
            />
          )}
        </section>
      )}

      {templateEditor ? (
        <TemplateModal
          key={templateEditor.item ? templateEditor.item.id : `new-${templateEditor.category}`}
          initial={templateEditor.item}
          defaultCategory={templateEditor.category}
          onClose={() => setTemplateEditor(null)}
        />
      ) : null}

      {letterEditor ? (
        <LetterModal
          key={letterEditor.item ? letterEditor.item.id : `new-${letterEditor.kind}`}
          initial={letterEditor.item}
          defaultKind={letterEditor.kind}
          onClose={() => setLetterEditor(null)}
        />
      ) : null}

      {archiveEditor ? (
        <ArchiveModal
          key={archiveEditor.item ? archiveEditor.item.id : `new-${archiveEditor.kind}`}
          initial={archiveEditor.item}
          defaultKind={archiveEditor.kind}
          onClose={() => setArchiveEditor(null)}
        />
      ) : null}

      <ConfirmModal
        open={deleteTarget !== null}
        title={
          deleteTarget?.type === "template"
            ? "Hapus template?"
            : deleteTarget?.type === "archive"
              ? "Hapus arsip dokumen?"
              : "Hapus arsip surat?"
        }
        message={
          deleteTarget
            ? `"${deleteTarget.label}" akan dihapus dari arsip. Tindakan ini tidak dapat dibatalkan.`
            : ""
        }
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          if (deleteTarget.type === "template") {
            if (await deleteTemplate(deleteTarget.id)) notify("Template dihapus.", "ok");
          } else if (deleteTarget.type === "archive") {
            if (await deleteArchive(deleteTarget.id)) notify("Arsip dokumen dihapus.", "ok");
          } else if (await deleteLetter(deleteTarget.id)) {
            notify("Arsip surat dihapus. Nomornya tidak akan dipakai ulang dan tercatat di Riwayat Perubahan.", "ok");
          }
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
