"use client";

import Link from "next/link";
import { useMemo, useState, type CSSProperties } from "react";
import { formatRupiah } from "../lib/config";
import type { ProgramItem, ProgramStatus, ProgramType } from "../lib/types";
import { prettyUrl } from "../lib/utils";
import { useApp } from "./AppProvider";
import { ProgramModal, STATUS_LABEL, STATUS_TONE } from "./ProgramModal";
import { Badge, ConfirmModal, EmptyState, Icon } from "./ui";

const STATUSES: ProgramStatus[] = ["belum", "proses", "terlaksana"];

// Daftar program kerja. bidangId = null berarti program organisasi.
export function ProgramList({
  bidangId,
  canEditThis,
  accent = "#5b4bdb",
  emptyHint,
}: {
  bidangId: string | null;
  canEditThis: boolean;
  accent?: string;
  emptyHint?: string;
}) {
  const { data, deleteProgram, setProgramStatus, notify } = useApp();
  const [statusFilter, setStatusFilter] = useState<ProgramStatus | "all">("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [editor, setEditor] = useState<{ program: ProgramItem | null; type: ProgramType } | null>(null);
  const [toDelete, setToDelete] = useState<ProgramItem | null>(null);

  const all = useMemo(
    () => data.programs.filter((program) => program.bidangId === bidangId),
    [data.programs, bidangId]
  );
  const years = useMemo(
    () => Array.from(new Set(all.map((program) => program.tahun))).sort((a, b) => b - a),
    [all]
  );
  const counts = {
    belum: all.filter((p) => p.status === "belum").length,
    proses: all.filter((p) => p.status === "proses").length,
    terlaksana: all.filter((p) => p.status === "terlaksana").length,
  };
  const shown = all.filter(
    (program) =>
      (statusFilter === "all" || program.status === statusFilter) &&
      (yearFilter === "all" || String(program.tahun) === yearFilter)
  );
  const tahunan = shown.filter((program) => program.type === "tahunan");
  const biasa = shown.filter((program) => program.type === "biasa");

  const actions = (program: ProgramItem) =>
    canEditThis ? (
      <div className="program-card-actions">
        <button
          type="button"
          className="icon-btn"
          title="Ubah program"
          aria-label={`Ubah program ${program.name}`}
          onClick={() => setEditor({ program, type: program.type })}
        >
          <Icon name="edit" size={15} />
        </button>
        <button
          type="button"
          className="icon-btn danger"
          title="Hapus program"
          aria-label={`Hapus program ${program.name}`}
          onClick={() => setToDelete(program)}
        >
          <Icon name="trash" size={15} />
        </button>
      </div>
    ) : null;

  const statusControl = (program: ProgramItem) =>
    canEditThis ? (
      <select
        className="status-select"
        value={program.status}
        aria-label={`Status ${program.name}`}
        onChange={async (event) => {
          const ok = await setProgramStatus(program.id, event.target.value as ProgramStatus);
          if (ok) notify("Status program diperbarui.", "ok");
        }}
      >
        {STATUSES.map((key) => (
          <option key={key} value={key}>
            {STATUS_LABEL[key]}
          </option>
        ))}
      </select>
    ) : (
      <Badge tone={STATUS_TONE[program.status]}>{STATUS_LABEL[program.status]}</Badge>
    );

  const links = (program: ProgramItem) =>
    program.links.length > 0 ? (
      <div className="link-list">
        {program.links.map((link, index) => (
          <a key={index} href={link} target="_blank" rel="noopener noreferrer" className="link-pill">
            <Icon name="link" size={12} />
            {prettyUrl(link).slice(0, 34)}
          </a>
        ))}
      </div>
    ) : null;

  return (
    <>
      <div className="status-summary">
        {STATUSES.map((key) => (
          <button
            key={key}
            type="button"
            className={`status-chip tone-${STATUS_TONE[key]} ${statusFilter === key ? "active" : ""}`}
            onClick={() => setStatusFilter(statusFilter === key ? "all" : key)}
          >
            <strong>{counts[key]}</strong>
            <span>{STATUS_LABEL[key]}</span>
          </button>
        ))}
        <div className="status-filters">
          <select value={yearFilter} onChange={(event) => setYearFilter(event.target.value)} aria-label="Filter tahun">
            <option value="all">Semua tahun</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          {canEditThis ? (
            <button type="button" className="btn btn-primary" onClick={() => setEditor({ program: null, type: "tahunan" })}>
              <Icon name="plus" size={16} />
              Tambah Program
            </button>
          ) : null}
        </div>
      </div>

      {all.length === 0 ? (
        <EmptyState icon="target" title="Belum ada program kerja" text={emptyHint ?? "Belum ada program kerja."} />
      ) : (
        <>
          <div className="section-label">
            <Icon name="clipboard" size={16} />
            <h3>Program Kerja Tahunan</h3>
            <span className="count">{tahunan.length}</span>
            <span className="line" />
          </div>
          {tahunan.length === 0 ? (
            <div className="small-empty">Tidak ada program tahunan untuk filter ini.</div>
          ) : (
            <div className="program-grid">
              {tahunan.map((program) => (
                <article className="program-card" key={program.id}>
                  <div className="program-card-top">
                    <div className="badge-row">
                      <Badge tone="violet">
                        <Icon name="clipboard" size={12} />
                        Tahunan · {program.tahun}
                      </Badge>
                    </div>
                    {actions(program)}
                  </div>
                  <Link href={`/program-kerja/${program.id}`} className="program-card-link">
                    <h3>{program.name}</h3>
                    {program.description ? <p className="program-desc">{program.description}</p> : null}
                    <div className="program-metrics">
                      <div className="program-metric">
                        <span>Penanggung Jawab</span>
                        <strong>
                          <Icon name="user" size={14} />
                          {program.penanggungJawab || "-"}
                        </strong>
                      </div>
                      <div className="program-metric">
                        <span>Total Anggaran</span>
                        <strong className="money">{formatRupiah(program.totalAnggaran)}</strong>
                      </div>
                    </div>
                  </Link>
                  {links(program)}
                  <div className="program-card-foot">
                    {statusControl(program)}
                    {program.report ? (
                      <Badge tone="green">
                        <Icon name="check" size={12} />
                        Laporan terisi
                      </Badge>
                    ) : (
                      <Badge tone="gray">Belum ada laporan</Badge>
                    )}
                    <Link href={`/program-kerja/${program.id}`} className="program-more">
                      Detail
                      <Icon name="chevronRight" size={14} />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}

          <div className="section-label">
            <Icon name="file" size={16} />
            <h3>Program Kerja Biasa</h3>
            <span className="count">{biasa.length}</span>
            <span className="line" />
          </div>
          {biasa.length === 0 ? (
            <div className="small-empty">Tidak ada program biasa untuk filter ini.</div>
          ) : (
            <div className="program-plain-list">
              {biasa.map((program) => (
                <article
                  className="program-plain"
                  key={program.id}
                  style={{ "--bidang-color": accent } as CSSProperties}
                >
                  <div>
                    <h3>
                      {program.name} <small className="muted">· {program.tahun}</small>
                    </h3>
                    {program.description ? <p>{program.description}</p> : null}
                    {links(program)}
                  </div>
                  <div className="plain-actions" style={{ alignItems: "center", gap: 8 }}>
                    {statusControl(program)}
                    {actions(program)}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {editor ? (
        <ProgramModal
          key={editor.program ? editor.program.id : "new"}
          initial={editor.program}
          defaultType={editor.type}
          bidangId={bidangId}
          onClose={() => setEditor(null)}
        />
      ) : null}

      <ConfirmModal
        open={toDelete !== null}
        title="Hapus program kerja?"
        message={toDelete ? `"${toDelete.name}" beserta laporan kegiatannya akan dihapus.` : ""}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          const ok = await deleteProgram(toDelete.id);
          if (ok) notify("Program kerja dihapus.", "ok");
          setToDelete(null);
        }}
      />
    </>
  );
}
