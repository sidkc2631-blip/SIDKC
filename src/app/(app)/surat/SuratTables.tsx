"use client";

import { Icon } from "../../../components/ui";
import { formatDate } from "../../../lib/config";
import type { ArchiveDoc, Letter, LetterKind, StoredFile } from "../../../lib/types";

export function LetterTable({
  kind,
  rows,
  canEdit,
  onEdit,
  onDelete,
  onOpenFile,
}: {
  kind: LetterKind;
  rows: Letter[];
  canEdit: boolean;
  onEdit: (letter: Letter) => void;
  onDelete: (letter: Letter) => void;
  onOpenFile: (file: StoredFile) => void;
}) {
  const auto = kind !== "masuk";

  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>Nomor</th>
            <th>Tanggal</th>
            {kind === "masuk" ? <th>Diterima</th> : null}
            <th>{kind === "masuk" ? "Pengirim" : "Tujuan"}</th>
            <th>Perihal</th>
            <th>File</th>
            {canEdit ? <th style={{ textAlign: "right" }}>Aksi</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((letter) => (
            <tr key={letter.id}>
              <td data-label="Nomor" className="cell-nowrap">
                <span className="mono cell-strong">{letter.number}</span>
                {auto ? (
                  <div className="cell-muted" style={{ fontSize: ".68rem", marginTop: 2 }}>
                    otomatis
                  </div>
                ) : null}
              </td>
              <td data-label="Tanggal" className="cell-nowrap">
                {formatDate(letter.date, "short")}
              </td>
              {kind === "masuk" ? (
                <td data-label="Diterima" className="cell-nowrap">
                  {letter.receivedDate ? formatDate(letter.receivedDate, "short") : "-"}
                </td>
              ) : null}
              <td data-label={kind === "masuk" ? "Pengirim" : "Tujuan"}>
                <span className="cell-strong">{letter.party}</span>
              </td>
              <td data-label="Perihal">{letter.subject}</td>
              <td data-label="File">
                {letter.file ? (
                  <button
                    type="button"
                    className="file-mini"
                    title={letter.file.name}
                    onClick={() => {
                      if (letter.file) onOpenFile(letter.file);
                    }}
                  >
                    <Icon name="file" size={14} />
                    <span>{letter.file.name}</span>
                  </button>
                ) : (
                  <span className="cell-muted">—</span>
                )}
              </td>
              {canEdit ? (
                <td data-label="Aksi" className="cell-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    title="Ubah data surat"
                    aria-label={`Ubah surat ${letter.number}`}
                    onClick={() => onEdit(letter)}
                  >
                    <Icon name="edit" size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="Hapus surat"
                    aria-label={`Hapus surat ${letter.number}`}
                    onClick={() => onDelete(letter)}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ArchiveTable({
  rows,
  canEdit,
  onEdit,
  onDelete,
  onOpenFile,
}: {
  rows: ArchiveDoc[];
  canEdit: boolean;
  onEdit: (doc: ArchiveDoc) => void;
  onDelete: (doc: ArchiveDoc) => void;
  onOpenFile: (file: StoredFile) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th>Nomor</th>
            <th>Tanggal</th>
            <th>Perihal</th>
            <th>File</th>
            {canEdit ? <th style={{ textAlign: "right" }}>Aksi</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((doc) => (
            <tr key={doc.id}>
              <td data-label="Nomor" className="cell-nowrap">
                <span className="mono cell-strong">{doc.number}</span>
              </td>
              <td data-label="Tanggal" className="cell-nowrap">
                {formatDate(doc.date, "short")}
              </td>
              <td data-label="Perihal">{doc.subject}</td>
              <td data-label="File">
                {doc.file ? (
                  <button
                    type="button"
                    className="file-mini"
                    title={doc.file.name}
                    onClick={() => {
                      if (doc.file) onOpenFile(doc.file);
                    }}
                  >
                    <Icon name="file" size={14} />
                    <span>{doc.file.name}</span>
                  </button>
                ) : (
                  <span className="cell-muted">—</span>
                )}
              </td>
              {canEdit ? (
                <td data-label="Aksi" className="cell-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    title="Ubah data arsip"
                    aria-label={`Ubah arsip ${doc.number}`}
                    onClick={() => onEdit(doc)}
                  >
                    <Icon name="edit" size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="Hapus arsip"
                    aria-label={`Hapus arsip ${doc.number}`}
                    onClick={() => onDelete(doc)}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
