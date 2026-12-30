"use client";

import { useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import { Avatar, ConfirmModal, EmptyState, Icon, Modal } from "../../../components/ui";
import {
  dayNames,
  dayNumberOf,
  formatDate,
  formatRupiah,
  monthShortOf,
  todayISO,
} from "../../../lib/config";
import { canEdit } from "../../../lib/permissions";
import type { Announcement, Piket } from "../../../lib/types";

export default function DashboardPage() {
  const { data, currentUser, bidangName, deleteAnnouncement, notify } = useApp();
  const [annEditor, setAnnEditor] = useState<Announcement | "new" | null>(null);
  const [annToDelete, setAnnToDelete] = useState<Announcement | null>(null);
  const [piketOpen, setPiketOpen] = useState(false);
  const [visionOpen, setVisionOpen] = useState(false);
  const [annYear, setAnnYear] = useState("all");

  if (!currentUser) return null;

  const canEditDashboard = canEdit(currentUser.role, "dashboard");

  const totalMembers = data.members.length;
  const activeMembers = data.members.filter((member) => {
    const status = member.memberStatus.toLowerCase();
    return status.includes("aktif") && !status.includes("tidak");
  }).length;

  const totalIn = data.transactions
    .filter((trx) => trx.type === "masuk")
    .reduce((sum, trx) => sum + trx.amount, 0);
  const totalOut = data.transactions
    .filter((trx) => trx.type === "keluar")
    .reduce((sum, trx) => sum + trx.amount, 0);
  const saldo = totalIn - totalOut;

  const allAnnouncements = [...data.announcements].sort((a, b) => b.date.localeCompare(a.date));
  const annYears = Array.from(new Set(allAnnouncements.map((item) => item.date.slice(0, 4)))).sort().reverse();
  const announcements = annYear === "all" ? allAnnouncements : allAnnouncements.filter((item) => item.date.startsWith(annYear));

  const now = new Date();
  const todayIndex = (now.getDay() + 6) % 7;
  const todayText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);

  const memberName = (id: string) => data.members.find((member) => member.id === id)?.name;

  const greetName = currentUser.name.split(" ")[0];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Dashboard</h1>
          <p>
            Halo, {greetName}
            {currentUser.role === "ketua_bidang" && currentUser.bidangId
              ? ` (Ketua Bidang ${bidangName(currentUser.bidangId)})`
              : ""}
            . Ringkasan organisasi untuk {todayText}.
          </p>
        </div>
      </div>

      <div className="stat-row">
        <div className="stat-card">
          <span className="stat-icon">
            <Icon name="users" size={24} />
          </span>
          <div className="stat-info">
            <div className="stat-label">Jumlah Anggota</div>
            <div className="stat-value">{totalMembers}</div>
            <div className="stat-sub">
              <span>{activeMembers} berstatus aktif</span>
              <span>{totalMembers - activeMembers} tidak aktif</span>
            </div>
          </div>
        </div>
        <div className="stat-card stat-primary">
          <span className="stat-deco" />
          <span className="stat-icon">
            <Icon name="wallet" size={24} />
          </span>
          <div className="stat-info">
            <div className="stat-label">Jumlah Kas</div>
            <div className="stat-value">{formatRupiah(saldo)}</div>
            <div className="stat-sub">
              <span>Masuk {formatRupiah(totalIn)}</span>
              <span>Keluar {formatRupiah(totalOut)}</span>
            </div>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="card-head">
          <div className="card-title">
            <span className="title-icon">
              <Icon name="flag" size={17} />
            </span>
            <div>
              <h2>Pengumuman</h2>
              <div className="card-sub">{announcements.length} pengumuman terbaru</div>
            </div>
          </div>
          {canEditDashboard ? (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setAnnEditor("new")}
            >
              <Icon name="plus" size={15} />
              Tambah
            </button>
          ) : null}
        </div>

        {announcements.length === 0 ? (
          <EmptyState
            icon="flag"
            title="Belum ada pengumuman"
            text="Pengumuman yang ditambahkan akan tampil di sini."
          />
        ) : (
          <div className="ann-list">
            {announcements.map((item) => (
              <article className="ann-item" key={item.id}>
                <div className="ann-date" aria-hidden="true">
                  <strong>{dayNumberOf(item.date)}</strong>
                  <small>{monthShortOf(item.date)}</small>
                </div>
                <div className="ann-body">
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </div>
                {canEditDashboard ? (
                  <div className="ann-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Ubah pengumuman ${item.title}`}
                      onClick={() => setAnnEditor(item)}
                    >
                      <Icon name="edit" size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Hapus pengumuman ${item.title}`}
                      onClick={() => setAnnToDelete(item)}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <div className="card-title">
            <span className="title-icon">
              <Icon name="calendar" size={17} />
            </span>
            <div>
              <h2>Jadwal Piket 7 Hari</h2>
              <div className="card-sub">Jadwal tetap Senin sampai Minggu, berlaku tiap minggu.</div>
            </div>
          </div>
          {canEditDashboard ? (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setPiketOpen(true)}
            >
              <Icon name="edit" size={14} />
              Atur Piket
            </button>
          ) : null}
        </div>

        <div className="piket-grid">
          {dayNames.map((day, index) => {
            const ids = (data.piket[String(index)] ?? []).filter((id) => memberName(id));
            return (
              <div className={`piket-day ${index === todayIndex ? "today" : ""}`} key={day}>
                <div className="piket-day-head">
                  <strong>{day}</strong>
                  {index === todayIndex ? <span className="piket-today-tag">Hari ini</span> : null}
                </div>
                {ids.length === 0 ? (
                  <span className="piket-empty">Belum ada petugas</span>
                ) : (
                  <div className="piket-members">
                    {ids.map((id) => {
                      const member = data.members.find((item) => item.id === id);
                      if (!member) return null;
                      return (
                        <div className="piket-member" key={id}>
                          <Avatar name={member.name} photo={member.photo} size={24} />
                          <span>{member.name}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div className="card-title">
            <span className="title-icon">
              <Icon name="target" size={17} />
            </span>
            <div>
              <h2>Visi &amp; Misi</h2>
              <div className="card-sub">Visi dan misi organisasi</div>
            </div>
          </div>
          {canEditDashboard ? (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setVisionOpen(true)}
            >
              <Icon name="edit" size={14} />
              Ubah
            </button>
          ) : null}
        </div>

        {data.vision || data.missions.length > 0 ? (
          <>
            {data.vision ? (
              <div className="vision-box">
                <span className="quote-mark" aria-hidden="true">
                  &ldquo;
                </span>
                <p>{data.vision}</p>
              </div>
            ) : null}
            {data.missions.length > 0 ? (
              <>
                <div className="misi-label">Misi</div>
                <ol className="misi-list">
                  {data.missions.map((mission, index) => (
                    <li key={`${index}-${mission}`}>
                      <span className="misi-num">{index + 1}</span>
                      <span>{mission}</span>
                    </li>
                  ))}
                </ol>
              </>
            ) : null}
          </>
        ) : (
          <EmptyState
            icon="target"
            title="Visi dan misi belum diisi"
            text="Isi visi dan misi agar tampil di dashboard."
          />
        )}
      </section>

      {annEditor ? (
        <AnnouncementModal
          key={annEditor === "new" ? "new" : annEditor.id}
          initial={annEditor === "new" ? null : annEditor}
          onClose={() => setAnnEditor(null)}
        />
      ) : null}

      {piketOpen ? <PiketModal onClose={() => setPiketOpen(false)} /> : null}
      {visionOpen ? <VisionModal onClose={() => setVisionOpen(false)} /> : null}

      <ConfirmModal
        open={annToDelete !== null}
        title="Hapus pengumuman?"
        message={
          annToDelete
            ? `Pengumuman "${annToDelete.title}" akan dihapus dari dashboard.`
            : ""
        }
        onClose={() => setAnnToDelete(null)}
        onConfirm={async () => {
          if (!annToDelete) return;
          const ok = await deleteAnnouncement(annToDelete.id);
          if (ok) notify("Pengumuman dihapus.", "ok");
          setAnnToDelete(null);
        }}
      />
    </>
  );
}

function AnnouncementModal({
  initial,
  onClose,
}: {
  initial: Announcement | null;
  onClose: () => void;
}) {
  const { saveAnnouncement, notify } = useApp();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [body, setBody] = useState(initial?.body ?? "");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError("Judul dan isi pengumuman wajib diisi.");
      return;
    }
    const ok = await saveAnnouncement({ title: title.trim(), date, body: body.trim() }, initial?.id);
    if (!ok) return;
    notify(initial ? "Pengumuman diperbarui." : "Pengumuman ditambahkan.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? "Ubah Pengumuman" : "Tambah Pengumuman"}
      subtitle="Pengumuman tampil di dashboard untuk semua peran."
    >
      <form onSubmit={submit}>
        {error ? (
          <div className="form-error">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="ann-title">
            Judul <span className="req">*</span>
          </label>
          <input
            id="ann-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Contoh: Rapat Evaluasi Akhir Tahun"
          />
        </div>
        <div className="field">
          <label htmlFor="ann-date">Tanggal</label>
          <input
            id="ann-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="ann-body">
            Isi pengumuman <span className="req">*</span>
          </label>
          <textarea
            id="ann-body"
            rows={5}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Tulis informasi yang perlu diketahui anggota..."
          />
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

function PiketModal({ onClose }: { onClose: () => void }) {
  const { data, setPiket, notify } = useApp();
  const [draft, setDraft] = useState<Piket>(() => {
    const copy: Piket = {};
    for (let index = 0; index < 7; index += 1) {
      copy[String(index)] = [...(data.piket[String(index)] ?? [])];
    }
    return copy;
  });

  const members = [...data.members].sort((a, b) => a.name.localeCompare(b.name));

  const addMember = (dayIndex: number, memberId: string) => {
    if (!memberId) return;
    setDraft((previous) => {
      const key = String(dayIndex);
      const current = previous[key] ?? [];
      if (current.includes(memberId)) return previous;
      return { ...previous, [key]: [...current, memberId] };
    });
  };

  const removeMember = (dayIndex: number, memberId: string) => {
    setDraft((previous) => ({
      ...previous,
      [String(dayIndex)]: (previous[String(dayIndex)] ?? []).filter((id) => id !== memberId),
    }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ok = await setPiket(draft);
    if (!ok) return;
    notify("Jadwal piket disimpan.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Atur Jadwal Piket"
      subtitle="Pilih anggota untuk tiap hari. Satu anggota bisa piket di lebih dari satu hari."
      size="lg"
    >
      <form onSubmit={submit}>
        {dayNames.map((day, dayIndex) => {
          const ids = (draft[String(dayIndex)] ?? []).filter((id) =>
            members.some((member) => member.id === id)
          );
          const available = members.filter((member) => !ids.includes(member.id));
          return (
            <div className="piket-edit-row" key={day}>
              <div className="piket-edit-head">
                <strong>{day}</strong>
              </div>
              <div className="piket-edit-members">
                {ids.length === 0 ? (
                  <span className="piket-empty">Belum ada petugas</span>
                ) : (
                  ids.map((id) => {
                    const member = members.find((item) => item.id === id);
                    if (!member) return null;
                    return (
                      <span className="piket-chip" key={id}>
                        {member.name}
                        <button
                          type="button"
                          aria-label={`Hapus ${member.name} dari piket ${day}`}
                          onClick={() => removeMember(dayIndex, id)}
                        >
                          <Icon name="close" size={13} />
                        </button>
                      </span>
                    );
                  })
                )}
                <select
                  className="piket-add-select"
                  value=""
                  aria-label={`Tambah anggota piket ${day}`}
                  onChange={(event) => {
                    addMember(dayIndex, event.target.value);
                    event.target.value = "";
                  }}
                >
                  <option value="">+ Tambah anggota</option>
                  {available.map((member) => (
                    <option key={member.id} value={member.id}>
                      {member.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            Simpan Jadwal
          </button>
        </div>
      </form>
    </Modal>
  );
}

function VisionModal({ onClose }: { onClose: () => void }) {
  const { data, saveVision, notify } = useApp();
  const [vision, setVision] = useState(data.vision);
  const [missions, setMissions] = useState(data.missions.join("\n"));
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!vision.trim()) {
      setError("Visi wajib diisi.");
      return;
    }
    const list = missions
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const ok = await saveVision(vision.trim(), list);
    if (!ok) return;
    notify("Visi dan misi disimpan.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Ubah Visi & Misi"
      subtitle="Visi dan misi tampil di dashboard untuk semua peran."
      size="lg"
    >
      <form onSubmit={submit}>
        {error ? (
          <div className="form-error">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="vision-text">
            Visi <span className="req">*</span>
          </label>
          <textarea
            id="vision-text"
            rows={3}
            value={vision}
            onChange={(event) => setVision(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="mission-text">Misi</label>
          <textarea
            id="mission-text"
            rows={6}
            value={missions}
            onChange={(event) => setMissions(event.target.value)}
          />
          <span className="form-hint">Tulis satu misi per baris.</span>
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
