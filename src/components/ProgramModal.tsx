"use client";

import { useState, type FormEvent } from "react";
import { formatRupiah } from "../lib/config";
import type { ProgramItem, ProgramStatus, ProgramType } from "../lib/types";
import { normalizeUrl } from "../lib/utils";
import { useApp } from "./AppProvider";
import { Icon, Modal } from "./ui";

export const STATUS_LABEL: Record<ProgramStatus, string> = {
  belum: "Belum Terlaksana",
  proses: "Proses",
  terlaksana: "Terlaksana",
};

export const STATUS_TONE: Record<ProgramStatus, "gray" | "amber" | "green"> = {
  belum: "gray",
  proses: "amber",
  terlaksana: "green",
};

export function ProgramModal({
  initial,
  defaultType = "tahunan",
  bidangId,
  onClose,
}: {
  initial: ProgramItem | null;
  defaultType?: ProgramType;
  bidangId: string | null; // null = program kerja organisasi
  onClose: () => void;
}) {
  const { data, currentUser, saveProgram, notify, bidangName } = useApp();
  const thisYear = new Date().getFullYear();

  const [type, setType] = useState<ProgramType>(initial?.type ?? defaultType);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [pj, setPj] = useState(initial?.penanggungJawab ?? "");
  const [budget, setBudget] = useState(initial?.totalAnggaran ? String(initial.totalAnggaran) : "");
  const [tahun, setTahun] = useState(String(initial?.tahun ?? thisYear));
  const [status, setStatus] = useState<ProgramStatus>(initial?.status ?? "belum");
  const [links, setLinks] = useState<string[]>(initial?.links?.length ? initial.links : [""]);
  const [error, setError] = useState("");

  if (!currentUser) return null;

  const budgetNumber = Number(budget || 0);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Nama program kerja wajib diisi.");
      return;
    }
    const yearNumber = Number(tahun);
    if (!Number.isInteger(yearNumber) || yearNumber < 2000 || yearNumber > 2100) {
      setError("Tahun tidak valid.");
      return;
    }
    if (type === "tahunan" && !pj.trim()) {
      setError("Penanggung jawab wajib diisi untuk program kerja tahunan.");
      return;
    }
    if (type === "tahunan" && budgetNumber <= 0) {
      setError("Total anggaran program tahunan wajib lebih dari 0.");
      return;
    }

    const ok = await saveProgram(
      {
        bidangId,
        tahun: yearNumber,
        status,
        links: links.filter((link) => link.trim()).map(normalizeUrl),
        type,
        name: name.trim(),
        description: description.trim(),
        penanggungJawab: pj.trim(),
        totalAnggaran: type === "tahunan" ? budgetNumber : 0,
      },
      initial?.id
    );
    if (!ok) return;
    notify(initial ? "Program kerja diperbarui." : "Program kerja ditambahkan.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? "Ubah Program Kerja" : "Tambah Program Kerja"}
      subtitle={bidangId ? `Program kerja bidang ${bidangName(bidangId)}.` : "Program kerja organisasi."}
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="choice-grid">
          <label className={`choice ${type === "tahunan" ? "active" : ""}`}>
            <input
              type="radio"
              name="program-type"
              checked={type === "tahunan"}
              onChange={() => setType("tahunan")}
            />
            <strong>
              <Icon name="clipboard" size={15} />
              Program Kerja Tahunan
            </strong>
            <small>Nama kegiatan, penanggung jawab, total anggaran, dan pelaporan kegiatan.</small>
          </label>
          <label className={`choice ${type === "biasa" ? "active" : ""}`}>
            <input
              type="radio"
              name="program-type"
              checked={type === "biasa"}
              onChange={() => setType("biasa")}
            />
            <strong>
              <Icon name="file" size={15} />
              Program Kerja Biasa
            </strong>
            <small>Hanya nama program dan teks penjelasan.</small>
          </label>
        </div>

        <div className="form-grid">
          <div className="field full">
            <label htmlFor="program-name">
              Nama program kerja <span className="req">*</span>
            </label>
            <input
              id="program-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={
                type === "tahunan"
                  ? "Contoh: Safari DK 2027"
                  : "Contoh: Pengelolaan Media Sosial"
              }
            />
          </div>

          <div className="field">
            <label htmlFor="program-tahun">
              Tahun <span className="req">*</span>
            </label>
            <input
              id="program-tahun"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={tahun}
              onChange={(event) => setTahun(event.target.value.replace(/[^\d]/g, ""))}
            />
          </div>

          <div className="field">
            <label htmlFor="program-status">Status</label>
            <select
              id="program-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ProgramStatus)}
            >
              {(Object.keys(STATUS_LABEL) as ProgramStatus[]).map((key) => (
                <option key={key} value={key}>
                  {STATUS_LABEL[key]}
                </option>
              ))}
            </select>
          </div>

          {type === "tahunan" ? (
            <>
              <div className="field">
                <label htmlFor="program-pj">
                  Penanggung jawab <span className="req">*</span>
                </label>
                <input
                  id="program-pj"
                  type="text"
                  list="pj-options"
                  value={pj}
                  onChange={(event) => setPj(event.target.value)}
                  placeholder="Nama penanggung jawab"
                />
              </div>
              <div className="field">
                <label htmlFor="program-budget">
                  Total anggaran <span className="req">*</span>
                </label>
                <div className="input-money">
                  <span>Rp</span>
                  <input
                    id="program-budget"
                    type="text"
                    inputMode="numeric"
                    value={budget}
                    onChange={(event) => setBudget(event.target.value.replace(/[^\d]/g, ""))}
                    placeholder="0"
                  />
                </div>
                <span className="form-hint">{formatRupiah(budgetNumber)}</span>
              </div>
            </>
          ) : null}

          <div className="field full">
            <label htmlFor="program-desc">Penjelasan</label>
            <textarea
              id="program-desc"
              rows={4}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder={
                type === "tahunan"
                  ? "Tujuan dan gambaran singkat kegiatan..."
                  : "Tulis penjelasan program kerja di sini..."
              }
            />
          </div>
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label>Tautan Google Drive</label>
          {links.map((link, index) => (
            <div className="link-row" key={index}>
              <input
                type="text"
                value={link}
                onChange={(event) =>
                  setLinks(links.map((item, i) => (i === index ? event.target.value : item)))
                }
                placeholder="https://drive.google.com/..."
              />
              <button
                type="button"
                className="icon-btn"
                aria-label="Hapus tautan"
                onClick={() => setLinks(links.length > 1 ? links.filter((_, i) => i !== index) : [""])}
              >
                <Icon name="close" size={16} />
              </button>
            </div>
          ))}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setLinks([...links, ""])}>
            <Icon name="plus" size={14} />
            Tambah tautan
          </button>
        </div>

        {type === "tahunan" && initial?.report ? (
          <p className="form-hint" style={{ marginTop: 10 }}>
            Laporan kegiatan yang sudah ada tetap tersimpan.
          </p>
        ) : null}

        <datalist id="pj-options">
          {data.members.map((member) => (
            <option key={member.id} value={member.name} />
          ))}
        </datalist>

        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            {initial ? "Simpan Perubahan" : "Tambah Program"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
