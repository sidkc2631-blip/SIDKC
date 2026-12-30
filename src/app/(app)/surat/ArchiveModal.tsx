"use client";

import { useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import { FilePicker, Icon, Modal } from "../../../components/ui";
import { todayISO } from "../../../lib/config";
import type { ArchiveDoc, ArchiveKind, StoredFile } from "../../../lib/types";

const ARCHIVE_TEXT: Record<
  ArchiveKind,
  {
    label: string;
    addTitle: string;
    editTitle: string;
    fileLabel: string;
    numberPlaceholder: string;
    subjectPlaceholder: string;
  }
> = {
  proposal: {
    label: "Proposal",
    addTitle: "Catat Proposal",
    editTitle: "Ubah Proposal",
    fileLabel: "File proposal",
    numberPlaceholder: "Contoh: 001/PROP/DKC/X/2026",
    subjectPlaceholder: "Contoh: Proposal Kegiatan Safari DK 2027",
  },
  lpj: {
    label: "LPJ",
    addTitle: "Catat LPJ",
    editTitle: "Ubah LPJ",
    fileLabel: "File LPJ",
    numberPlaceholder: "Contoh: 001/LPJ/DKC/XI/2026",
    subjectPlaceholder: "Contoh: LPJ Kegiatan Safari DK 2026",
  },
};

export function ArchiveModal({
  initial,
  defaultKind,
  onClose,
}: {
  initial: ArchiveDoc | null;
  defaultKind: ArchiveKind;
  onClose: () => void;
}) {
  const { saveArchive, notify } = useApp();
  const kind: ArchiveKind = initial?.kind ?? defaultKind;
  const text = ARCHIVE_TEXT[kind];

  const [number, setNumber] = useState(initial?.number ?? "");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [files, setFiles] = useState<StoredFile[]>(initial?.file ? [initial.file] : []);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!number.trim()) {
      setError("Nomor wajib diisi.");
      return;
    }
    if (!date) {
      setError("Tanggal wajib diisi.");
      return;
    }
    if (!subject.trim()) {
      setError("Perihal wajib diisi.");
      return;
    }

    const ok = await saveArchive(
      {
        kind,
        number: number.trim(),
        date,
        subject: subject.trim(),
        file: files[0] ?? null,
      },
      initial?.id
    );
    if (!ok) return;
    notify(
      initial ? `Arsip ${text.label} diperbarui.` : `${text.label} dicatat di arsip.`,
      "ok"
    );
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? text.editTitle : text.addTitle}
      subtitle={`Arsip ${text.label}: nomor, tanggal, perihal, dan file dokumen.`}
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="form-grid">
          <div className="field">
            <label htmlFor="archive-number">
              Nomor <span className="req">*</span>
            </label>
            <input
              id="archive-number"
              type="text"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder={text.numberPlaceholder}
            />
          </div>
          <div className="field">
            <label htmlFor="archive-date">
              Tanggal <span className="req">*</span>
            </label>
            <input
              id="archive-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="field full">
            <label htmlFor="archive-subject">
              Perihal <span className="req">*</span>
            </label>
            <input
              id="archive-subject"
              type="text"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder={text.subjectPlaceholder}
            />
          </div>
          <div className="field full">
            <span className="field-label">File dokumen</span>
            <FilePicker
            area="surat"
              files={files}
              onChange={setFiles}
              multiple={false}
              label={`Pilih ${text.fileLabel.toLowerCase()}`}
              hint="Satu file PDF atau Word."
            />
          </div>
        </div>

        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            {initial ? "Simpan Perubahan" : text.addTitle}
          </button>
        </div>
      </form>
    </Modal>
  );
}
