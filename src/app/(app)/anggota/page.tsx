"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "../../../components/AppProvider";
import { CredentialsModal, randomPassword } from "../../../components/CredentialsModal";
import { Avatar, Badge, ConfirmModal, EmptyState, Icon, Modal } from "../../../components/ui";
import { formatDate } from "../../../lib/config";
import {
  canEdit,
  canSeeBirthInfo,
  isAdmin,
  roleNeedsBidang,
  roleLabel,
  ROLE_LABEL,
  ROLE_ORDER,
  type Role,
  type Tone,
} from "../../../lib/permissions";
import type { Bidang, Member } from "../../../lib/types";
import { MemberFormModal } from "./MemberFormModal";

function statusTone(status: string): Tone {
  const value = status.toLowerCase();
  if (value.includes("tidak") || value.includes("non") || value.includes("berhenti")) return "gray";
  if (value.includes("aktif")) return "green";
  if (value.includes("cuti") || value.includes("libur")) return "amber";
  return "violet";
}

function OrgNode({ member, lead = false }: { member: Member; lead?: boolean }) {
  return (
    <div className={`org-node ${lead ? "org-node-lead" : ""}`}>
      <Avatar name={member.name} photo={member.photo} size={lead ? 54 : 46} />
      <strong>{member.name}</strong>
      <span className="org-role">{roleLabel(member.role)}</span>
      {member.nta ? <span className="org-nta">{member.nta}</span> : null}
    </div>
  );
}

function TreeLevel({ nodes }: { nodes: ReactNode[] }) {
  return (
    <div className={`org-branches ${nodes.length === 1 ? "single" : ""}`}>
      {nodes.map((node, index) => (
        <div className="org-branch" key={index}>
          <span className="org-branch-stem" />
          {node}
        </div>
      ))}
    </div>
  );
}

type AnggotaTab = "struktur" | "anggota";

export default function AnggotaPage() {
  const { data, currentUser, bidangName, deleteMember, setMemberRole, notify } = useApp();
  const [bidangFilter, setBidangFilter] = useState("all");
  const [passwordTarget, setPasswordTarget] = useState<Member | null>(null);
  const [emailTarget, setEmailTarget] = useState<Member | null>(null);
  const [tab, setTab] = useState<AnggotaTab>("struktur");
  const [search, setSearch] = useState("");
  const [memberEditor, setMemberEditor] = useState<Member | "new" | null>(null);
  const [memberToDelete, setMemberToDelete] = useState<Member | null>(null);
  const treeScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab !== "struktur") return;
    const el = treeScrollRef.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
  }, [tab]);

  if (!currentUser) return null;

  const canEditMembers = canEdit(currentUser.role, "anggota");
  const admin = isAdmin(currentUser.role);

  const sortedMembers = [...data.members].sort(
    (a, b) =>
      ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role) || a.name.localeCompare(b.name)
  );

  const keyword = search.trim().toLowerCase();
  const seeBirth = canSeeBirthInfo(currentUser.role);
  // Admin hanya muncul di tab Akun & Peran, tidak di daftar anggota.
  const listedMembers = sortedMembers.filter((member) => member.role !== "admin");
  const filtered = listedMembers.filter(
    (member) =>
      (bidangFilter === "all" || member.bidangId === bidangFilter) &&
      (!keyword ||
        [member.name, member.nta, member.rank, member.memberStatus, seeBirth ? member.birthPlace : "", bidangName(member.bidangId)]
          .join(" ")
          .toLowerCase()
          .includes(keyword))
  );

  const ketua = sortedMembers.find((member) => member.role === "ketua");
  const wakil = sortedMembers.find((member) => member.role === "wakil");
  const coreOrder: Role[] = ["sekretaris", "bendahara"];
  const core = sortedMembers
    .filter((member) => coreOrder.includes(member.role))
    .sort((a, b) => coreOrder.indexOf(a.role) - coreOrder.indexOf(b.role));

  const leadersOf = (bidang: Bidang) =>
    sortedMembers.filter(
      (member) => member.role === "ketua_bidang" && member.bidangId === bidang.id
    );
  const regularOf = (bidang: Bidang) =>
    sortedMembers.filter((member) => member.role === "anggota" && member.bidangId === bidang.id);

  const strukturSection = (
    <section className="card">
      <div className="card-head">
        <div className="card-title">
          <span className="title-icon">
            <Icon name="layers" size={17} />
          </span>
          <div>
            <h2>Pohon Struktur</h2>
            <div className="card-sub">
              Ketua, Wakil Ketua, Sekretaris, Bendahara, lalu Ketua Bidang tiap bidang.
              <span className="tree-hint"> Geser bagan ke samping untuk melihat bidang lain.</span>
            </div>
          </div>
        </div>
        {admin ? (
          <span className="result-count">Jabatan diatur di bagian Akun &amp; Peran Pengguna</span>
        ) : null}
      </div>

      <div className="tree-scroll" ref={treeScrollRef}>
        <div className="org-tree">
          {ketua ? (
            <OrgNode member={ketua} lead />
          ) : (
            <div className="org-node org-node-empty">Ketua belum diatur</div>
          )}

          {wakil ? (
            <>
              <span className="org-link" />
              <TreeLevel nodes={[<OrgNode key={wakil.id} member={wakil} />]} />
            </>
          ) : null}

          {core.length > 0 ? (
            <>
              <span className="org-link" />
              <TreeLevel
                nodes={core.map((member) => (
                  <OrgNode key={member.id} member={member} />
                ))}
              />
            </>
          ) : null}

          {data.bidang.length > 0 ? (
            <>
              <span className="org-link" />
              <TreeLevel
                nodes={data.bidang.map((bidang) => {
                  const leaders = leadersOf(bidang);
                  return (
                    <div className="org-branch-body" key={bidang.id}>
                      <span className="org-bidang-label">
                        <span className="dot" style={{ background: bidang.color }} />
                        {bidang.name}
                      </span>
                      <div className="org-branch-nodes">
                        {leaders.length > 0 ? (
                          leaders.map((member) => (
                            <OrgNode key={member.id} member={member} />
                          ))
                        ) : (
                          <div className="org-node org-node-empty">
                            Belum ada ketua bidang
                          </div>
                        )}
                      </div>
                      <div className="org-members">
                        {regularOf(bidang).map((member) => (
                          <div className="org-member" key={member.id}>
                            <Avatar name={member.name} photo={member.photo} size={26} />
                            <span>{member.name}</span>
                          </div>
                        ))}
                        {regularOf(bidang).length === 0 ? <span className="cell-muted">Belum ada anggota</span> : null}
                      </div>
                    </div>
                  );
                })}
              />
            </>
          ) : null}
        </div>
      </div>
    </section>
  );

  const anggotaSection = (
    <section className="card">
      <div className="card-head">
        <div className="card-title">
          <span className="title-icon">
            <Icon name="users" size={17} />
          </span>
          <div>
            <h2>Tabel Anggota</h2>
            <div className="card-sub">Informasi ringkas tiap anggota organisasi.</div>
          </div>
        </div>
      </div>

      <div className="table-toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama, NTA, pangkat, atau status..."
            aria-label="Cari anggota"
          />
        </div>
        <select value={bidangFilter} onChange={(event) => setBidangFilter(event.target.value)} aria-label="Filter bidang" className="account-select" style={{ maxWidth: 220 }}>
          <option value="all">Semua bidang</option>
          {data.bidang.map((bidang) => (
            <option key={bidang.id} value={bidang.id}>
              {bidang.name}
            </option>
          ))}
        </select>
        <span className="result-count">
          Menampilkan {filtered.length} dari {listedMembers.length} anggota
        </span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="search"
          title="Anggota tidak ditemukan"
          text="Coba kata kunci lain atau hapus pencarian."
        />
      ) : (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Nama</th>
                <th>Bidang</th>
                {seeBirth ? <th>Tempat, Tanggal Lahir</th> : null}
                <th>Pangkat</th>
                <th>NTA</th>
                <th>Status Kepengurusan</th>
                {canEditMembers ? <th style={{ textAlign: "right" }}>Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((member) => (
                <tr key={member.id}>
                  <td data-label="Nama">
                    <div className="person">
                      <Avatar name={member.name} photo={member.photo} size={34} />
                      <div>
                        <strong>{member.name}</strong>
                        <div className="cell-muted">
                          {roleLabel(member.role)}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Bidang">{member.bidangId ? bidangName(member.bidangId) : "—"}</td>
                  {seeBirth ? (
                    <td data-label="Tempat, Tanggal Lahir">
                      <div className="cell-strong">{member.birthPlace || "-"}</div>
                      <div className="cell-muted">{formatDate(member.birthDate)}</div>
                    </td>
                  ) : null}
                  <td data-label="Pangkat">{member.rank || "-"}</td>
                  <td data-label="NTA" className="mono">
                    {member.nta || "-"}
                  </td>
                  <td data-label="Status Kepengurusan">
                    <Badge tone={statusTone(member.memberStatus)}>
                      {member.memberStatus || "-"}
                    </Badge>
                  </td>
                  {canEditMembers ? (
                    <td data-label="Aksi" className="cell-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        title="Ubah data anggota"
                        aria-label={`Ubah data ${member.name}`}
                        onClick={() => setMemberEditor(member)}
                      >
                        <Icon name="edit" size={16} />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );

  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Daftar Anggota &amp; Struktur</h1>
          <p>
            Pohon struktur kepengurusan dan tabel data anggota {listedMembers.length} orang.
            Pilih tab untuk melihat pohon struktur atau tabel anggota. Struktur tersusun
            otomatis dari peran dan bidang di bagian Akun & Peran.
          </p>
        </div>
        <div className="page-actions">
          {admin ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setMemberEditor("new")}
            >
              <Icon name="plus" size={16} />
              Tambah Anggota
            </button>
          ) : null}
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Bagian anggota dan struktur">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "struktur"}
          className={`tab ${tab === "struktur" ? "active" : ""}`}
          onClick={() => setTab("struktur")}
        >
          <Icon name="layers" size={16} />
          Pohon Struktur
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "anggota"}
          className={`tab ${tab === "anggota" ? "active" : ""}`}
          onClick={() => setTab("anggota")}
        >
          <Icon name="users" size={16} />
          Tabel Anggota
          <span className="tab-count">{listedMembers.length}</span>
        </button>
      </div>

      {tab === "struktur" ? strukturSection : anggotaSection}

      {admin ? (
        <section className="card">
          <div className="card-head">
            <div className="card-title">
              <span className="title-icon">
                <Icon name="shield" size={17} />
              </span>
              <div>
                <h2>Akun &amp; Peran Pengguna</h2>
                <div className="card-sub">
                  Hanya Admin yang mengatur akun, peran, bidang, dan kata sandi. Setiap Anggota dan Ketua Bidang wajib punya satu bidang; satu bidang hanya punya satu Ketua Bidang. Peran sendiri tidak dapat diubah.
                </div>
              </div>
            </div>
          </div>

          {data.bidang.length === 0 ? (
            <div className="notice">
              <Icon name="info" size={16} />
              <span>
                Belum ada bidang. Tambah bidang di menu <Link href="/bidang"><strong>Bidang</strong></Link> dulu.
              </span>
            </div>
          ) : null}

          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Nama &amp; Email</th>
                  <th>Peran</th>
                  <th>Bidang</th>
                  <th style={{ textAlign: "right" }}>Akun</th>
                </tr>
              </thead>
              <tbody>
                {sortedMembers.map((member) => {
                  const isSelf = member.id === currentUser.id;
                  const changeRole = async (nextRole: Role, nextBidang: string | null) => {
                    const bidang = roleNeedsBidang(nextRole) ? nextBidang ?? data.bidang[0]?.id ?? null : null;
                    const ok = await setMemberRole(member.id, nextRole, bidang);
                    if (ok) notify(`${member.name}: ${ROLE_LABEL[nextRole]}${bidang ? ` · ${bidangName(bidang)}` : ""}.`, "ok");
                  };
                  return (
                    <tr key={member.id}>
                      <td data-label="Nama & Email">
                        <div className="person">
                          <Avatar name={member.name} photo={member.photo} size={34} />
                          <div>
                            <strong>
                              {member.name}
                              {isSelf ? <span className="self-tag">Anda</span> : null}
                            </strong>
                            <div className="cell-muted">{member.email}</div>
                          </div>
                        </div>
                      </td>
                      <td data-label="Peran">
                        <select
                          className="account-select"
                          value={member.role}
                          disabled={isSelf}
                          aria-label={`Peran ${member.name}`}
                          onChange={(event) => changeRole(event.target.value as Role, member.bidangId)}
                        >
                          {ROLE_ORDER.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABEL[role]}
                            </option>
                          ))}
                        </select>
                        {isSelf ? (
                          <div className="cell-muted" style={{ marginTop: 4 }}>
                            Peran sendiri tidak dapat diubah.
                          </div>
                        ) : null}
                      </td>
                      <td data-label="Bidang">
                        {roleNeedsBidang(member.role) ? (
                          <select
                            className="account-select"
                            value={member.bidangId ?? ""}
                            aria-label={`Bidang ${member.name}`}
                            onChange={(event) => event.target.value && changeRole(member.role, event.target.value)}
                          >
                            <option value="">— Pilih bidang —</option>
                            {data.bidang.map((bidang) => (
                              <option key={bidang.id} value={bidang.id}>
                                {bidang.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="cell-muted">—</span>
                        )}
                      </td>
                      <td data-label="Akun" className="cell-actions">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setPasswordTarget(member)}>
                          <Icon name="key" size={13} />
                          Atur Sandi
                        </button>
                        <button type="button" className="icon-btn" title="Ubah email login" aria-label={`Ubah email ${member.name}`} onClick={() => setEmailTarget(member)}>
                          <Icon name="mail" size={16} />
                        </button>
                        {!isSelf ? (
                          <button type="button" className="icon-btn danger" title="Hapus akun" aria-label={`Hapus ${member.name}`} onClick={() => setMemberToDelete(member)}>
                            <Icon name="trash" size={16} />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {!canEditMembers ? (
        <p className="form-hint">
          Ingin mengubah foto atau tempat dan tanggal lahir Anda? Buka <Link href="/profil">Profil Saya</Link>.
        </p>
      ) : null}

      {passwordTarget ? <PasswordModal member={passwordTarget} onClose={() => setPasswordTarget(null)} /> : null}
      {emailTarget ? <EmailModal member={emailTarget} onClose={() => setEmailTarget(null)} /> : null}

      {memberEditor ? (
        <MemberFormModal
          key={memberEditor === "new" ? "new" : memberEditor.id}
          initial={memberEditor === "new" ? null : memberEditor}
          onClose={() => setMemberEditor(null)}
        />
      ) : null}

      <ConfirmModal
        open={memberToDelete !== null}
        title="Hapus anggota?"
        message={
          memberToDelete
            ? `${memberToDelete.name} beserta akunnya akan dihapus dan tidak bisa masuk lagi. Namanya tetap tampil sebagai teks di catatan lama; jadwal piketnya dibersihkan.`
            : ""
        }
        onClose={() => setMemberToDelete(null)}
        onConfirm={async () => {
          if (!memberToDelete) return;
          const ok = await deleteMember(memberToDelete.id);
          if (ok) notify("Anggota dihapus.", "ok");
          setMemberToDelete(null);
        }}
      />
    </div>
  );
}

function PasswordModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const { resetPassword, notify } = useApp();
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  if (result) return <CredentialsModal name={member.name} email={member.email} password={result} onClose={onClose} />;

  const submit = async (password: string) => {
    if (password.length < 8) {
      notify("Kata sandi minimal 8 karakter.", "error");
      return;
    }
    setBusy(true);
    const created = await resetPassword(member.id, password);
    setBusy(false);
    if (created) setResult(created);
  };

  return (
    <Modal open onClose={onClose} title="Atur Sandi" subtitle={`Akun ${member.name}`} size="sm">
      <p className="form-hint" style={{ marginBottom: 12 }}>
        Sandi lama tidak dapat dilihat. Sandi baru akan tampil sekali setelah disimpan.
      </p>
      <div className="field">
        <label htmlFor="pw-custom">Sandi baru</label>
        <input id="pw-custom" type="text" value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Minimal 8 karakter" />
      </div>
      <div className="form-actions end">
        <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setCustom(randomPassword())}>
          <Icon name="key" size={14} />
          Buat otomatis
        </button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => submit(custom)}>
          {busy ? "Menyimpan..." : "Simpan Sandi"}
        </button>
      </div>
    </Modal>
  );
}

function EmailModal({ member, onClose }: { member: Member; onClose: () => void }) {
  const { changeMemberEmail, notify } = useApp();
  const [email, setEmail] = useState(member.email);
  const [busy, setBusy] = useState(false);
  return (
    <Modal open onClose={onClose} title="Ubah Email Login" subtitle={`Akun ${member.name}`} size="sm">
      <div className="field">
        <label htmlFor="email-new">Email baru</label>
        <input id="email-new" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </div>
      <div className="form-actions end">
        <button type="button" className="btn btn-outline" onClick={onClose}>
          Batal
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            const ok = await changeMemberEmail(member.id, email);
            setBusy(false);
            if (ok) {
              notify("Email login diperbarui.", "ok");
              onClose();
            }
          }}
        >
          Simpan
        </button>
      </div>
    </Modal>
  );
}
