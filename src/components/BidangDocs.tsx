"use client";

import { useState, type FormEvent } from "react";
import { formatBytes, formatDate, todayISO } from "../lib/config";
import type { BidangDoc } from "../lib/types";
import { normalizeUrl, prettyUrl } from "../lib/utils";
import { useApp } from "./AppProvider";
import { ConfirmModal, EmptyState, FilePicker, FileTile, Icon, Modal } from "./ui";

export function BidangDocs({ bidangId, canEditThis }: { bidangId: string; canEditThis: boolean }) {
  const { data, deleteBidangDoc, addDocCategory, renameDocCategory, deleteDocCategory, openFile, notify } = useApp();
  const [catFilter, setCatFilter] = useState("all");
  const [yearFilter, setYearFilter] = useState("all");
  const [editor, setEditor] = useState<{ doc: BidangDoc | null } | null>(null);
  const [toDelete, setToDelete] = useState<BidangDoc | null>(null);
  const [catOpen, setCatOpen] = useState(false);

  const categories = data.docCategories.filter((c) => c.bidangId === bidangId);
  const docs = data.bidangDocs.filter((d) => d.bidangId === bidangId).sort((a, b) => b.date.localeCompare(a.date));
  const years = Array.from(new Set(docs.map((d) => d.date.slice(0, 4)))).sort().reverse();
  const shown = docs.filter((d) => (catFilter === "all" || d.categoryId === catFilter) && (yearFilter === "all" || d.date.startsWith(yearFilter)));

  return (
    <>
      <div className="toolbar">
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label="Filter kategori">
          <option value="all">Semua kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} aria-label="Filter tahun">
          <option value="all">Semua tahun</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        {canEditThis ? (
          <div className="toolbar-end" style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn btn-outline" onClick={() => setCatOpen(true)}>
              <Icon name="folder" size={15} />
              Kelola Kategori
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => (categories.length ? setEditor({ doc: null }) : (setCatOpen(true), notify("Buat kategori dulu sebelum menambah dokumen.", "info")))}
            >
              <Icon name="plus" size={16} />
              Tambah Dokumen
            </button>
          </div>
        ) : null}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="folder" title="Belum ada dokumen" text="Dokumen bidang yang ditambahkan akan tampil di sini." />
      ) : (
        <div className="doc-list">
          {shown.map((doc) => (
            <article className="doc-item" key={doc.id}>
              <div className="doc-main">
                <span className="badge badge-indigo">{categories.find((c) => c.id === doc.categoryId)?.name ?? "-"}</span>
                <h3>{doc.title}</h3>
                {doc.description ? <p>{doc.description}</p> : null}
                <small className="muted">{formatDate(doc.date, "short")}</small>
                <div className="file-list">
                  {doc.files.map((file, i) => (
                    <div className="file-row" key={i}>
                      <FileTile name={file.name} />
                      <div className="file-row-info">
                        <strong>{file.name}</strong>
                        <small>{formatBytes(file.size)}</small>
                      </div>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => openFile(file)}>
                        <Icon name="external" size={14} />
                        Buka
                      </button>
                    </div>
                  ))}
                  {doc.link ? (
                    <a className="link-pill" href={doc.link} target="_blank" rel="noopener noreferrer">
                      <Icon name="link" size={12} />
                      {prettyUrl(doc.link)}
                    </a>
                  ) : null}
                </div>
              </div>
              {canEditThis ? (
                <div className="row-actions">
                  <button type="button" className="icon-btn" aria-label={`Ubah ${doc.title}`} onClick={() => setEditor({ doc })}>
                    <Icon name="edit" size={15} />
                  </button>
                  <button type="button" className="icon-btn danger" aria-label={`Hapus ${doc.title}`} onClick={() => setToDelete(doc)}>
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}

      {editor ? <DocModal bidangId={bidangId} initial={editor.doc} onClose={() => setEditor(null)} /> : null}
      {catOpen ? (
        <CategoryModal
          bidangId={bidangId}
          onClose={() => setCatOpen(false)}
          add={addDocCategory}
          rename={renameDocCategory}
          remove={deleteDocCategory}
        />
      ) : null}
      <ConfirmModal
        open={toDelete !== null}
        title="Hapus dokumen?"
        message={toDelete ? `"${toDelete.title}" akan dihapus.` : ""}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          const ok = await deleteBidangDoc(toDelete.id);
          if (ok) notify("Dokumen dihapus.", "ok");
        }}
      />
    </>
  );
}

function DocModal({ bidangId, initial, onClose }: { bidangId: string; initial: BidangDoc | null; onClose: () => void }) {
  const { data, saveBidangDoc, notify } = useApp();
  const categories = data.docCategories.filter((c) => c.bidangId === bidangId);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? categories[0]?.id ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [files, setFiles] = useState(initial?.files ?? []);
  const [link, setLink] = useState(initial?.link ?? "");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setError("Judul dokumen wajib diisi.");
    if (!categoryId) return setError("Pilih kategori.");
    if (files.length === 0 && !link.trim()) return setError("Tambahkan minimal satu file atau satu tautan.");
    const ok = await saveBidangDoc({ bidangId, categoryId, title, description, date, files, link: link.trim() ? normalizeUrl(link) : "" }, initial?.id);
    if (!ok) return;
    notify(initial ? "Dokumen diperbarui." : "Dokumen ditambahkan.", "ok");
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={initial ? "Ubah Dokumen" : "Tambah Dokumen"} size="lg">
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="bd-title">Judul <span className="req">*</span></label>
            <input id="bd-title" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="bd-cat">Kategori</label>
            <select id="bd-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="bd-date">Tanggal</label>
            <input id="bd-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field full">
            <label htmlFor="bd-desc">Keterangan</label>
            <textarea id="bd-desc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="field full">
            <label>File</label>
            <FilePicker files={files} onChange={setFiles} />
          </div>
          <div className="field full">
            <label htmlFor="bd-link">Tautan (opsional)</label>
            <input id="bd-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/..." />
          </div>
        </div>
        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            Simpan
          </button>
        </div>
      </form>
    </Modal>
  );
}

function CategoryModal({
  bidangId,
  onClose,
  add,
  rename,
  remove,
}: {
  bidangId: string;
  onClose: () => void;
  add: (bidangId: string, name: string) => Promise<boolean>;
  rename: (id: string, name: string) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}) {
  const { data, notify } = useApp();
  const [name, setName] = useState("");
  const categories = data.docCategories.filter((c) => c.bidangId === bidangId);
  return (
    <Modal open onClose={onClose} title="Kategori Dokumen" subtitle="Kategori ini hanya berlaku untuk bidang ini." size="md">
      <div style={{ display: "grid", gap: 8 }}>
        {categories.length === 0 ? <div className="small-empty">Belum ada kategori.</div> : null}
        {categories.map((c) => (
          <div className="file-row" key={c.id}>
            <div className="file-row-info">
              <input
                defaultValue={c.name}
                aria-label={`Nama kategori ${c.name}`}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (!v) e.target.value = c.name;
                  else if (v !== c.name) rename(c.id, v);
                }}
              />
            </div>
            <button
              type="button"
              className="icon-btn danger"
              aria-label={`Hapus kategori ${c.name}`}
              onClick={async () => {
                if (await remove(c.id)) notify("Kategori dihapus.", "ok");
              }}
            >
              <Icon name="trash" size={16} />
            </button>
          </div>
        ))}
      </div>
      <form
        style={{ marginTop: 16 }}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (await add(bidangId, name)) setName("");
        }}
      >
        <div className="link-row">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama kategori baru" />
          <button type="submit" className="btn btn-primary">
            <Icon name="plus" size={15} />
            Tambah
          </button>
        </div>
      </form>
    </Modal>
  );
}
