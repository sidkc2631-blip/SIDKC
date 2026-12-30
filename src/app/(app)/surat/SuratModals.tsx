"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import { FilePicker, Icon, Modal, type IconName } from "../../../components/ui";
import { todayISO } from "../../../lib/config";
import type {
  Letter,
  LetterKind,
  StoredFile,
  TemplateCategory,
  TemplateItem,
} from "../../../lib/types";

const TEMPLATE_CATEGORIES: { key: TemplateCategory; icon: IconName; hint: string }[] = [
  { key: "Surat", icon: "send", hint: "Format surat resmi untuk surat keluar organisasi." },
  { key: "Proposal", icon: "file", hint: "Template proposal kegiatan atau sponsorship." },
  { key: "LPJ", icon: "clipboard", hint: "Laporan Pertanggungjawaban kegiatan atau keuangan." },
  { key: "Nota Dinas", icon: "mail", hint: "Format nota dinas untuk komunikasi internal." },
];

function errorBox(message: string) {
  return (
    <div className="form-error" role="alert">
      <Icon name="info" size={15} />
      <span>{message}</span>
    </div>
  );
}

export function TemplateModal({
  initial,
  defaultCategory,
  onClose,
}: {
  initial: TemplateItem | null;
  defaultCategory: TemplateCategory;
  onClose: () => void;
}) {
  const { saveTemplate, notify } = useApp();
  const [category, setCategory] = useState<TemplateCategory>(
    initial?.category ?? defaultCategory
  );
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [files, setFiles] = useState<StoredFile[]>(initial?.file ? [initial.file] : []);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Nama template wajib diisi.");
      return;
    }
    if (files.length === 0) {
      setError("Pilih file template yang akan diunggah.");
      return;
    }
    const ok = await saveTemplate(
      {
        category,
        name: name.trim(),
        description: description.trim(),
        file: files[0] ?? null,
      },
      initial?.id
    );
    if (!ok) return;
    notify(initial ? "Template diperbarui." : "Template ditambahkan.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? "Ubah Template" : "Tambah Template"}
      subtitle="Template berupa file yang bisa diunduh oleh pengguna yang berhak."
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        {error ? errorBox(error) : null}

        <div className="choice-grid">
          {TEMPLATE_CATEGORIES.map((item) => (
            <label
              key={item.key}
              className={`choice ${category === item.key ? "active" : ""}`}
            >
              <input
                type="radio"
                name="template-category"
                checked={category === item.key}
                onChange={() => setCategory(item.key)}
              />
              <strong>
                <Icon name={item.icon} size={15} />
                {item.key}
              </strong>
              <small>{item.hint}</small>
            </label>
          ))}
        </div>

        <div className="field">
          <label htmlFor="template-name">
            Nama template <span className="req">*</span>
          </label>
          <input
            id="template-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Template Proposal Kegiatan"
          />
        </div>

        <div className="field">
          <label htmlFor="template-desc">Deskripsi</label>
          <textarea
            id="template-desc"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Untuk kegiatan apa template ini dipakai..."
          />
        </div>

        <div className="field">
          <span className="field-label">
            File template <span className="req">*</span>
          </span>
          <FilePicker
            area="surat"
            files={files}
            onChange={setFiles}
            multiple={false}
            label="Pilih file template"
            hint="Satu file, misalnya PDF atau Word."
          />
        </div>

        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            {initial ? "Simpan Perubahan" : "Tambah Template"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

const LETTER_TEXT: Record<
  LetterKind,
  {
    addTitle: string;
    editTitle: string;
    subtitle: string;
    partyLabel: string;
    partyPlaceholder: string;
    fileLabel: string;
    successAdd: string;
  }
> = {
  masuk: {
    addTitle: "Catat Surat Masuk",
    editTitle: "Ubah Surat Masuk",
    subtitle: "Catat surat yang diterima organisasi beserta file scan.",
    partyLabel: "Pengirim",
    partyPlaceholder: "Contoh: Bagian Kemahasiswaan Kampus",
    fileLabel: "File scan surat masuk",
    successAdd: "Surat masuk dicatat.",
  },
  keluar: {
    addTitle: "Buat Surat Keluar",
    editTitle: "Ubah Surat Keluar",
    subtitle: "Nomor surat dibuat otomatis berdasarkan tanggal surat.",
    partyLabel: "Tujuan",
    partyPlaceholder: "Contoh: BEM Universitas",
    fileLabel: "File surat keluar",
    successAdd: "Surat keluar dibuat.",
  },
  nota: {
    addTitle: "Buat Nota Dinas",
    editTitle: "Ubah Nota Dinas",
    subtitle: "Nomor nota dinas dibuat otomatis berdasarkan tanggal.",
    partyLabel: "Tujuan",
    partyPlaceholder: "Contoh: Seluruh Pengurus",
    fileLabel: "File nota dinas",
    successAdd: "Nota dinas dibuat.",
  },
};

export function LetterModal({
  initial,
  defaultKind,
  onClose,
}: {
  initial: Letter | null;
  defaultKind: LetterKind;
  onClose: () => void;
}) {
  const { addLetter, updateLetter, notify, previewLetterNumber } = useApp();
  const kind: LetterKind = initial?.kind ?? defaultKind;
  const text = LETTER_TEXT[kind];

  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [receivedDate, setReceivedDate] = useState(initial?.receivedDate ?? "");
  const [number, setNumber] = useState(initial?.number ?? "");
  const [party, setParty] = useState(initial?.party ?? "");
  const [subject, setSubject] = useState(initial?.subject ?? "");
  const [files, setFiles] = useState<StoredFile[]>(initial?.file ? [initial.file] : []);
  const [error, setError] = useState("");

  const auto = kind !== "masuk";
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (kind === "masuk" || !date) return;
    let cancelled = false;
    previewLetterNumber(kind, date).then((value) => {
      if (!cancelled) setPreview(value);
    });
    return () => {
      cancelled = true;
    };
  }, [kind, date, previewLetterNumber]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (kind === "masuk" && !number.trim()) {
      setError("Nomor surat wajib diisi untuk surat masuk.");
      return;
    }
    if (!date) {
      setError("Tanggal wajib diisi.");
      return;
    }
    if (!party.trim()) {
      setError(`${text.partyLabel} wajib diisi.`);
      return;
    }
    if (!subject.trim()) {
      setError("Perihal wajib diisi.");
      return;
    }

    const file = files[0] ?? null;

    if (initial) {
      const updated = await updateLetter(initial.id, {
        date,
        receivedDate: kind === "masuk" ? receivedDate : undefined,
        party: party.trim(),
        subject: subject.trim(),
        file,
      });
      if (!updated) return;
      notify("Data surat diperbarui.", "ok");
      onClose();
      return;
    }

    const added = await addLetter({
      kind,
      date,
      receivedDate: kind === "masuk" ? receivedDate : undefined,
      number: kind === "masuk" ? number.trim() : undefined,
      party: party.trim(),
      subject: subject.trim(),
      file,
    });
    if (!added) return;
    notify(auto ? `${text.successAdd} Nomor ${preview}.` : text.successAdd, "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? text.editTitle : text.addTitle}
      subtitle={text.subtitle}
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        {error ? errorBox(error) : null}

        {auto ? (
          <div className="auto-number-box">
            <span className="an-icon">
              <Icon name="refresh" size={17} />
            </span>
            <div>
              <small>{initial ? "Nomor surat" : "Nomor otomatis"}</small>
              <strong>{initial ? initial.number : preview}</strong>
            </div>
          </div>
        ) : null}

        <div className="form-grid">
          {kind === "masuk" ? (
            <div className="field">
              <label htmlFor="letter-number">
                Nomor surat <span className="req">*</span>
              </label>
              <input
                id="letter-number"
                type="text"
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                placeholder="Contoh: 015/UND/KM/XI/2026"
              />
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="letter-date">
              {kind === "masuk" ? "Tanggal surat" : "Tanggal"} <span className="req">*</span>
            </label>
            <input
              id="letter-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>

          {kind === "masuk" ? (
            <div className="field">
              <label htmlFor="letter-received">Tanggal diterima</label>
              <input
                id="letter-received"
                type="date"
                value={receivedDate}
                onChange={(event) => setReceivedDate(event.target.value)}
              />
            </div>
          ) : null}

          <div className={`field ${kind === "masuk" ? "" : "full"}`}>
            <label htmlFor="letter-party">
              {text.partyLabel} <span className="req">*</span>
            </label>
            <input
              id="letter-party"
              type="text"
              value={party}
              onChange={(event) => setParty(event.target.value)}
              placeholder={text.partyPlaceholder}
            />
          </div>

          <div className="field full">
            <label htmlFor="letter-subject">
              Perihal <span className="req">*</span>
            </label>
            <input
              id="letter-subject"
              type="text"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="Contoh: Undangan Rapat Koordinasi"
            />
          </div>

          <div className="field full">
            <span className="field-label">File scan</span>
            <FilePicker
            area="surat"
              files={files}
              onChange={setFiles}
              multiple={false}
              label={`Pilih ${text.fileLabel.toLowerCase()}`}
              hint="Satu file PDF atau foto."
            />
          </div>
        </div>

        {initial && auto ? (
          <p className="form-hint" style={{ marginTop: 10 }}>
            Nomor surat tidak berubah saat data diubah.
          </p>
        ) : null}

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
