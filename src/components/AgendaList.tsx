"use client";

import { useMemo, useState, type FormEvent } from "react";
import { formatDate } from "../lib/config";
import type { Agenda, AgendaStatus } from "../lib/types";
import { useApp } from "./AppProvider";
import { Badge, ConfirmModal, EmptyState, FilePicker, Icon, Modal } from "./ui";

const STATUS_LABEL: Record<AgendaStatus, string> = {
  terjadwal: "Terjadwal",
  selesai: "Selesai",
  batal: "Batal",
};
const STATUS_TONE: Record<AgendaStatus, "sky" | "green" | "red"> = {
  terjadwal: "sky",
  selesai: "green",
  batal: "red",
};

function timeText(agenda: Agenda) {
  if (agenda.startTime && agenda.endTime) return `${agenda.startTime}–${agenda.endTime}`;
  return agenda.startTime || agenda.endTime || "";
}

// Daftar agenda. bidangId = null berarti agenda organisasi.
export function AgendaList({ bidangId, canEditThis }: { bidangId: string | null; canEditThis: boolean }) {
  const { data, deleteAgenda, notify, openFile } = useApp();
  const [yearFilter, setYearFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<AgendaStatus | "all">("all");
  const [editor, setEditor] = useState<{ agenda: Agenda | null } | null>(null);
  const [toDelete, setToDelete] = useState<Agenda | null>(null);

  const all = useMemo(
    () =>
      data.agendas
        .filter((agenda) => agenda.bidangId === bidangId)
        .sort((a, b) => (b.date || "").localeCompare(a.date || "")),
    [data.agendas, bidangId]
  );
  const years = Array.from(new Set(all.map((a) => a.date.slice(0, 4)).filter(Boolean))).sort().reverse();
  const shown = all.filter(
    (agenda) =>
      (yearFilter === "all" || agenda.date.startsWith(yearFilter)) &&
      (statusFilter === "all" || agenda.status === statusFilter)
  );

  const delegates = (agenda: Agenda) => [
    ...agenda.delegateIds.map((id) => data.members.find((m) => m.id === id)?.name ?? "(anggota dihapus)"),
    ...agenda.delegateNames,
  ];

  const rowActions = (agenda: Agenda) =>
    canEditThis ? (
      <div className="row-actions">
        <button type="button" className="icon-btn" aria-label={`Ubah agenda ${agenda.title}`} onClick={() => setEditor({ agenda })}>
          <Icon name="edit" size={15} />
        </button>
        <button type="button" className="icon-btn danger" aria-label={`Hapus agenda ${agenda.title}`} onClick={() => setToDelete(agenda)}>
          <Icon name="trash" size={15} />
        </button>
      </div>
    ) : null;

  return (
    <>
      <div className="toolbar">
        <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} aria-label="Filter tahun">
          <option value="all">Semua tahun</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as AgendaStatus | "all")} aria-label="Filter status">
          <option value="all">Semua status</option>
          {(Object.keys(STATUS_LABEL) as AgendaStatus[]).map((key) => (
            <option key={key} value={key}>
              {STATUS_LABEL[key]}
            </option>
          ))}
        </select>
        {canEditThis ? (
          <button type="button" className="btn btn-primary toolbar-end" onClick={() => setEditor({ agenda: null })}>
            <Icon name="plus" size={16} />
            Tambah Agenda
          </button>
        ) : null}
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="calendar" title="Belum ada agenda" text={all.length ? "Tidak ada agenda untuk filter ini." : "Agenda yang ditambahkan akan tampil di sini."} />
      ) : (
        <>
          <div className="table-wrap agenda-table">
            <table className="data">
              <thead>
                <tr>
                  <th>Agenda</th>
                  <th>Tanggal & Jam</th>
                  <th>Tempat</th>
                  <th>Utusan</th>
                  <th>Status</th>
                  {canEditThis ? <th /> : null}
                </tr>
              </thead>
              <tbody>
                {shown.map((agenda) => (
                  <tr key={agenda.id}>
                    <td>
                      <strong>{agenda.title || "(tanpa judul)"}</strong>
                      {agenda.notes ? <div className="cell-sub">{agenda.notes}</div> : null}
                      {agenda.files.map((file, i) => (
                        <button type="button" key={i} className="link-pill linkbtn" onClick={() => openFile(file)}>
                          <Icon name="paperclip" size={12} />
                          {file.name}
                        </button>
                      ))}
                    </td>
                    <td>
                      {agenda.date ? formatDate(agenda.date, "short") : "-"}
                      <div className="cell-sub">{timeText(agenda)}</div>
                    </td>
                    <td>{agenda.place || "-"}</td>
                    <td>{delegates(agenda).join(", ") || "-"}</td>
                    <td>
                      <Badge tone={STATUS_TONE[agenda.status]}>{STATUS_LABEL[agenda.status]}</Badge>
                    </td>
                    {canEditThis ? <td>{rowActions(agenda)}</td> : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="agenda-cards">
            {shown.map((agenda) => (
              <article className="agenda-card" key={agenda.id}>
                <div className="agenda-card-top">
                  <Badge tone={STATUS_TONE[agenda.status]}>{STATUS_LABEL[agenda.status]}</Badge>
                  {rowActions(agenda)}
                </div>
                <h3>{agenda.title || "(tanpa judul)"}</h3>
                <dl>
                  {agenda.date ? (
                    <div>
                      <dt><Icon name="calendar" size={13} /></dt>
                      <dd>{formatDate(agenda.date, "short")} {timeText(agenda)}</dd>
                    </div>
                  ) : null}
                  {agenda.place ? (
                    <div>
                      <dt><Icon name="pin" size={13} /></dt>
                      <dd>{agenda.place}</dd>
                    </div>
                  ) : null}
                  {delegates(agenda).length ? (
                    <div>
                      <dt><Icon name="users" size={13} /></dt>
                      <dd>{delegates(agenda).join(", ")}</dd>
                    </div>
                  ) : null}
                </dl>
                {agenda.notes ? <p className="cell-sub">{agenda.notes}</p> : null}
              </article>
            ))}
          </div>
        </>
      )}

      {editor ? <AgendaModal bidangId={bidangId} initial={editor.agenda} onClose={() => setEditor(null)} /> : null}

      <ConfirmModal
        open={toDelete !== null}
        title="Hapus agenda?"
        message={toDelete ? `Agenda "${toDelete.title || "tanpa judul"}" akan dihapus.` : ""}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          const ok = await deleteAgenda(toDelete.id);
          if (ok) notify("Agenda dihapus.", "ok");
        }}
      />
    </>
  );
}

function AgendaModal({ bidangId, initial, onClose }: { bidangId: string | null; initial: Agenda | null; onClose: () => void }) {
  const { data, saveAgenda, notify } = useApp();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [startTime, setStartTime] = useState(initial?.startTime ?? "");
  const [endTime, setEndTime] = useState(initial?.endTime ?? "");
  const [place, setPlace] = useState(initial?.place ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [status, setStatus] = useState<AgendaStatus>(initial?.status ?? "terjadwal");
  const [files, setFiles] = useState(initial?.files ?? []);
  const [ids, setIds] = useState<string[]>(initial?.delegateIds ?? []);
  const [names, setNames] = useState<string[]>(initial?.delegateNames ?? []);
  const [freeName, setFreeName] = useState("");
  const [pick, setPick] = useState("");
  const [error, setError] = useState("");

  const addFree = () => {
    const value = freeName.trim();
    if (value) setNames([...names, value]);
    setFreeName("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const finalNames = freeName.trim() ? [...names, freeName.trim()] : names;
    const filled = [title, date, startTime, endTime, place, notes].some((v) => v.trim()) || files.length > 0 || ids.length > 0 || finalNames.length > 0;
    if (!filled) {
      setError("Isi minimal satu kolom agenda.");
      return;
    }
    const ok = await saveAgenda(
      { bidangId, title, date, startTime, endTime, place, notes, status, files, delegateIds: ids, delegateNames: finalNames },
      initial?.id
    );
    if (!ok) return;
    notify(initial ? "Agenda diperbarui." : "Agenda ditambahkan.", "ok");
    onClose();
  };

  const candidates = data.members.filter((m) => !ids.includes(m.id));

  return (
    <Modal open onClose={onClose} title={initial ? "Ubah Agenda" : "Tambah Agenda"} subtitle="Semua kolom boleh kosong, asal minimal satu terisi." size="lg">
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="ag-title">Judul agenda</label>
            <input id="ag-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Contoh: Si A narasumber di sekolah A" />
          </div>
          <div className="field">
            <label htmlFor="ag-date">Tanggal</label>
            <input id="ag-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ag-status">Status</label>
            <select id="ag-status" value={status} onChange={(e) => setStatus(e.target.value as AgendaStatus)}>
              {(Object.keys(STATUS_LABEL) as AgendaStatus[]).map((key) => (
                <option key={key} value={key}>
                  {STATUS_LABEL[key]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ag-start">Jam mulai</label>
            <input id="ag-start" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ag-end">Jam selesai</label>
            <input id="ag-end" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </div>
          <div className="field full">
            <label htmlFor="ag-place">Tempat</label>
            <input id="ag-place" value={place} onChange={(e) => setPlace(e.target.value)} />
          </div>
          <div className="field full">
            <label>Utusan</label>
            <div className="chip-wrap">
              {ids.map((id) => (
                <span className="file-chip" key={id}>
                  {data.members.find((m) => m.id === id)?.name ?? id}
                  <button type="button" aria-label="Hapus utusan" onClick={() => setIds(ids.filter((x) => x !== id))}>
                    <Icon name="close" size={13} />
                  </button>
                </span>
              ))}
              {names.map((name, i) => (
                <span className="file-chip" key={`${name}-${i}`}>
                  {name}
                  <button type="button" aria-label="Hapus utusan" onClick={() => setNames(names.filter((_, x) => x !== i))}>
                    <Icon name="close" size={13} />
                  </button>
                </span>
              ))}
            </div>
            <div className="link-row">
              <select
                value={pick}
                onChange={(e) => {
                  if (e.target.value) setIds([...ids, e.target.value]);
                  setPick("");
                }}
              >
                <option value="">+ Pilih dari anggota...</option>
                {candidates.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="link-row">
              <input
                value={freeName}
                onChange={(e) => setFreeName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addFree();
                  }
                }}
                placeholder="Atau ketik nama lain, lalu Enter"
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={addFree}>
                Tambah
              </button>
            </div>
          </div>
          <div className="field full">
            <label htmlFor="ag-notes">Keterangan</label>
            <textarea id="ag-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="field full">
            <label>Lampiran</label>
            <FilePicker files={files} onChange={setFiles} label="Pilih lampiran" />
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
