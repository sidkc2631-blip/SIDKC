"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useApp } from "../../../../components/AppProvider";
import { ProgramModal, STATUS_LABEL, STATUS_TONE } from "../../../../components/ProgramModal";
import {
  Badge,
  ConfirmModal,
  EmptyState,
  FilePicker,
  FileTile,
  Icon,
  Modal,
} from "../../../../components/ui";
import { formatDateTime, formatRupiah } from "../../../../lib/config";
import { canEditProgram } from "../../../../lib/permissions";
import type { StoredFile, ProgramItem } from "../../../../lib/types";

export default function ProgramDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data, currentUser, deleteProgram, notify, openFile } = useApp();
  const [editOpen, setEditOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] ?? "" : rawId ?? "";
  const program = data.programs.find((item) => item.id === id);

  if (!currentUser) return null;

  if (!program) {
    return (
      <div className="stack">
        <Link href="/program-kerja" className="back-link">
          <Icon name="arrowLeft" size={15} />
          Kembali ke Program Kerja
        </Link>
        <div className="card">
          <EmptyState
            icon="target"
            title="Program kerja tidak ditemukan"
            text="Program kerja mungkin sudah dihapus atau alamatnya salah."
          >
            <Link href="/program-kerja" className="btn btn-primary">
              Lihat Program Kerja
            </Link>
          </EmptyState>
        </div>
      </div>
    );
  }

  const bidang = data.bidang.find((item) => item.id === program.bidangId);
  const canManage = canEditProgram(currentUser, program);
  const report = program.report;

  const backHref = program.bidangId ? `/bidang/${program.bidangId}` : "/program-kerja";
  return (
    <div className="stack">
      <Link href={backHref} className="back-link">
        <Icon name="arrowLeft" size={15} />
        {program.bidangId ? `Kembali ke Bidang ${bidang?.name ?? ""}` : "Kembali ke Program Kerja"}
      </Link>

      <section className="card">
        <div className="detail-head">
          <div>
            <div className="detail-chips">
              <Badge tone="violet">
                <Icon name="target" size={12} />
                Program Kerja {program.type === "tahunan" ? "Tahunan" : "Biasa"}
              </Badge>
              <Badge tone="gray">{program.tahun}</Badge>
              <Badge tone={STATUS_TONE[program.status]}>{STATUS_LABEL[program.status]}</Badge>
              {bidang ? (
                <span className="org-bidang-label" style={{ marginBottom: 0 }}>
                  <span className="dot" style={{ background: bidang.color }} />
                  {bidang.name}
                </span>
              ) : null}
            </div>
            <h1>{program.name}</h1>
          </div>

          {canManage ? (
            <div className="page-actions">
              {program.type === "tahunan" ? (
                <button
                  type="button"
                  className="btn btn-soft"
                  onClick={() => setReportOpen(true)}
                >
                  <Icon name="edit" size={15} />
                  {report ? "Ubah Laporan" : "Tulis Laporan"}
                </button>
              ) : null}
              <button type="button" className="btn btn-outline" onClick={() => setEditOpen(true)}>
                <Icon name="edit" size={15} />
                Ubah
              </button>
              <button type="button" className="btn btn-danger" onClick={() => setDeleteOpen(true)}>
                <Icon name="trash" size={15} />
                Hapus
              </button>
            </div>
          ) : null}
        </div>

        {program.description ? <p className="detail-desc">{program.description}</p> : null}
        {program.links.length > 0 ? (
          <div className="link-list">
            {program.links.map((link, index) => (
              <a key={index} href={link} target="_blank" rel="noopener noreferrer" className="link-pill">
                <Icon name="link" size={12} />
                {link.replace(/^https?:\/\//, "").slice(0, 48)}
              </a>
            ))}
          </div>
        ) : null}

        {program.type === "tahunan" ? (
          <div className="detail-metrics">
            <div className="metric-box">
              <span>Penanggung Jawab</span>
              <strong>
                <Icon name="user" size={15} />
                {program.penanggungJawab || "-"}
              </strong>
            </div>
            <div className="metric-box">
              <span>Total Anggaran</span>
              <strong className="money">{formatRupiah(program.totalAnggaran)}</strong>
            </div>
            <div className="metric-box">
              <span>Status Laporan</span>
              <strong>
                {report ? (
                  <Badge tone="green">
                    <Icon name="check" size={12} />
                    Laporan terisi
                  </Badge>
                ) : (
                  <Badge tone="gray">Belum ada laporan</Badge>
                )}
              </strong>
            </div>
          </div>
        ) : (
          <p className="form-hint" style={{ marginTop: 16 }}>
            Program kerja biasa hanya berisi nama dan teks penjelasan.
          </p>
        )}
      </section>

      {program.type === "tahunan" ? (
        <section className="card">
          <div className="card-head">
            <div className="card-title">
              <span className="title-icon">
                <Icon name="clipboard" size={17} />
              </span>
              <div>
                <h2>Pelaporan Kegiatan</h2>
                <div className="card-sub">
                  Laporan pelaksanaan kegiatan dan file lampiran.
                </div>
              </div>
            </div>
            {canManage ? (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => setReportOpen(true)}
              >
                <Icon name="edit" size={14} />
                {report ? "Ubah Laporan" : "Tulis Laporan"}
              </button>
            ) : null}
          </div>

          {report ? (
            <div className="report-box">
              {report.text ? <p className="report-text">{report.text}</p> : null}
              {report.files.length > 0 ? (
                <div className="file-list">
                  {report.files.map((file, index) => (
                    <div className="file-row" key={`${file.name}-${index}`}>
                      <FileTile name={file.name} />
                      <div className="file-row-info">
                        <strong>{file.name}</strong>
                        <small>{formatBytesSafe(file.size)}</small>
                      </div>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => openFile(file)}
                      >
                        <Icon name="external" size={14} />
                        Buka
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="report-meta">
                <Icon name="calendar" size={13} />
                Terakhir diperbarui {formatDateTime(report.updatedAt)}
              </div>
            </div>
          ) : (
            <EmptyState
              icon="clipboard"
              title="Belum ada laporan kegiatan"
              text="Tulis laporan pelaksanaan dan lampirkan file setelah kegiatan selesai."
            >
              {canManage ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setReportOpen(true)}
                >
                  <Icon name="edit" size={15} />
                  Tulis Laporan
                </button>
              ) : null}
            </EmptyState>
          )}
        </section>
      ) : null}

      {editOpen ? (
        <ProgramModal initial={program} bidangId={program.bidangId} onClose={() => setEditOpen(false)} />
      ) : null}

      {reportOpen ? (
        <ReportModal program={program} onClose={() => setReportOpen(false)} />
      ) : null}

      <ConfirmModal
        open={deleteOpen}
        title="Hapus program kerja?"
        message={`"${program.name}" beserta laporan kegiatannya akan dihapus.`}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async () => {
          const ok = await deleteProgram(program.id);
          if (!ok) return;
          notify("Program kerja dihapus.", "ok");
          router.push(backHref);
        }}
      />
    </div>
  );
}

function formatBytesSafe(size: number) {
  if (!size) return "0 B";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function ReportModal({ program, onClose }: { program: ProgramItem; onClose: () => void }) {
  const { saveReport, notify } = useApp();
  const [text, setText] = useState(program.report?.text ?? "");
  const [files, setFiles] = useState<StoredFile[]>(program.report?.files ?? []);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim() && files.length === 0) {
      setError("Isi laporan atau lampirkan minimal satu file.");
      return;
    }
    const ok = await saveReport(program.id, { text, files });
    if (!ok) return;
    notify("Laporan kegiatan disimpan.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={program.report ? "Ubah Laporan Kegiatan" : "Tulis Laporan Kegiatan"}
      subtitle={program.name}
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
          <label htmlFor="report-text">Isi laporan</label>
          <textarea
            id="report-text"
            rows={8}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Tulis hasil pelaksanaan kegiatan: waktu, tempat, jumlah peserta, hasil, dan evaluasi..."
          />
        </div>
        <div className="field">
          <span className="field-label">File lampiran</span>
          <FilePicker
            files={files}
            onChange={setFiles}
            label="Pilih file laporan atau dokumentasi"
            hint="PDF, Word, Excel, atau foto."
          />
        </div>
        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            Simpan Laporan
          </button>
        </div>
      </form>
    </Modal>
  );
}
