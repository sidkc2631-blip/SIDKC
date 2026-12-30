"use client";

import { useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import {
  ConfirmModal,
  EmptyState,
  FilePicker,
  FileTile,
  Icon,
  Modal,
} from "../../../components/ui";
import { formatBytes, formatDate } from "../../../lib/config";
import { canEdit } from "../../../lib/permissions";
import type { Material, StoredFile } from "../../../lib/types";
import { normalizeUrl, prettyUrl } from "../../../lib/utils";

export default function MateriPage() {
  const { data, currentUser, deleteMaterial, notify, openFile } = useApp();
  const [search, setSearch] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [editor, setEditor] = useState<Material | "new" | null>(null);
  const [toDelete, setToDelete] = useState<Material | null>(null);

  if (!currentUser) return null;

  const canEditMateri = canEdit(currentUser.role, "materi");

  const keyword = search.trim().toLowerCase();
  const materials = [...data.materials].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const years = Array.from(new Set(materials.map((material) => material.createdAt.slice(0, 4)))).sort().reverse();
  const byYear = yearFilter === "all" ? materials : materials.filter((material) => material.createdAt.startsWith(yearFilter));
  const filtered = keyword
    ? byYear.filter((material) =>
        [
          material.title,
          material.description,
          material.link,
          ...material.files.map((file) => file.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(keyword)
      )
    : byYear;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Materi Safari DK</h1>
          <p>
            Kumpulan file materi untuk pematerian Safari DK, seperti PDF, PPTX, dan dokumen
            pendukung lain, beserta link pendukung.
          </p>
        </div>
        <div className="page-actions">
          {canEditMateri ? (
            <button type="button" className="btn btn-primary" onClick={() => setEditor("new")}>
              <Icon name="plus" size={16} />
              Tambah Materi
            </button>
          ) : null}
        </div>
      </div>

      <div className="table-toolbar" style={{ marginBottom: 18 }}>
        <div className="search-box">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari judul materi atau nama file..."
            aria-label="Cari materi"
          />
        </div>
        <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)} aria-label="Filter tahun" className="account-select" style={{ maxWidth: 140 }}>
          <option value="all">Semua tahun</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <span className="result-count">
          Menampilkan {filtered.length} dari {materials.length} materi
        </span>
      </div>

      {materials.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="book"
            title="Belum ada materi"
            text="Tambahkan file materi atau link agar bisa dipakai pemateri saat Safari DK."
          >
            {canEditMateri ? (
              <button type="button" className="btn btn-primary" onClick={() => setEditor("new")}>
                <Icon name="plus" size={15} />
                Tambah Materi Pertama
              </button>
            ) : null}
          </EmptyState>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="search"
            title="Materi tidak ditemukan"
            text="Coba kata kunci lain atau hapus pencarian."
          />
        </div>
      ) : (
        <div className="materi-grid">
          {filtered.map((material) => (
            <article className="materi-card" key={material.id}>
              <div className="materi-top">
                {material.files.length > 0 ? (
                  <FileTile name={material.files[0].name} size="lg" />
                ) : (
                  <FileTile name="link" size="lg" linkIcon />
                )}
                {canEditMateri ? (
                  <div className="program-card-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Ubah materi"
                      aria-label={`Ubah materi ${material.title}`}
                      onClick={() => setEditor(material)}
                    >
                      <Icon name="edit" size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Hapus materi"
                      aria-label={`Hapus materi ${material.title}`}
                      onClick={() => setToDelete(material)}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                ) : null}
              </div>

              <h3 className="materi-title">{material.title}</h3>
              {material.description ? (
                <p className="materi-desc">{material.description}</p>
              ) : null}

              {material.files.length > 0 ? (
                <div className="materi-files">
                  {material.files.map((file, index) => (
                    <div className="mat-file" key={`${file.name}-${index}`}>
                      <FileTile name={file.name} size="sm" />
                      <div className="mat-file-info">
                        <strong>{file.name}</strong>
                        <small>{formatBytes(file.size)}</small>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Buka file"
                        aria-label={`Buka file ${file.name}`}
                        onClick={() => openFile(file)}
                      >
                        <Icon name="external" size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {material.link ? (
                <a
                  className="link-pill"
                  href={normalizeUrl(material.link)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={material.link}
                >
                  <Icon name="link" size={15} />
                  <span>{prettyUrl(normalizeUrl(material.link))}</span>
                  <Icon name="external" size={14} />
                </a>
              ) : null}

              <div className="materi-foot">
                <span>Ditambahkan {formatDate(material.createdAt, "short")}</span>
                <span>
                  {material.files.length > 0
                    ? `${material.files.length} file`
                    : ""}
                  {material.files.length > 0 && material.link ? " · " : ""}
                  {material.link ? "1 link" : ""}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {editor ? (
        <MaterialModal
          key={editor === "new" ? "new" : editor.id}
          initial={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
        />
      ) : null}

      <ConfirmModal
        open={toDelete !== null}
        title="Hapus materi?"
        message={
          toDelete
            ? `Materi "${toDelete.title}" beserta daftar filenya akan dihapus.`
            : ""
        }
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          const ok = await deleteMaterial(toDelete.id);
          if (ok) notify("Materi dihapus.", "ok");
          setToDelete(null);
        }}
      />
    </>
  );
}

function MaterialModal({
  initial,
  onClose,
}: {
  initial: Material | null;
  onClose: () => void;
}) {
  const { saveMaterial, notify } = useApp();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [link, setLink] = useState(initial?.link ?? "");
  const [files, setFiles] = useState<StoredFile[]>(initial?.files ?? []);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!title.trim()) {
      setError("Judul materi wajib diisi.");
      return;
    }
    if (files.length === 0 && !link.trim()) {
      setError("Isi minimal satu file atau link materi.");
      return;
    }
    const ok = await saveMaterial(
      {
        title: title.trim(),
        description: description.trim(),
        link: link.trim() ? normalizeUrl(link) : "",
        files,
      },
      initial?.id
    );
    if (!ok) return;
    notify(initial ? "Materi diperbarui." : "Materi ditambahkan.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? "Ubah Materi" : "Tambah Materi"}
      subtitle="Satu materi bisa berisi file, link, atau keduanya."
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor="material-title">
            Judul materi <span className="req">*</span>
          </label>
          <input
            id="material-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Contoh: Modul 1 — Keorganisasian & Kepemimpinan"
          />
        </div>

        <div className="field">
          <label htmlFor="material-desc">Deskripsi</label>
          <textarea
            id="material-desc"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ringkasan isi materi dan kapan sebaiknya dipakai..."
          />
        </div>

        <div className="field">
          <span className="field-label">File materi</span>
          <FilePicker
            files={files}
            onChange={setFiles}
            label="Pilih file materi (bisa lebih dari satu)"
            hint="PDF, PPTX, DOCX, XLSX, dan lainnya."
          />
        </div>

        <div className="field">
          <label htmlFor="material-link">Link materi (opsional)</label>
          <input
            id="material-link"
            type="text"
            inputMode="url"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="https://drive.google.com/..."
          />
          <span className="form-hint">
            Bisa berupa link Google Drive, YouTube, atau sumber lain.
          </span>
        </div>

        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            {initial ? "Simpan Perubahan" : "Tambah Materi"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
