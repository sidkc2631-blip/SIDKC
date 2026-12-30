"use client";

import { useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import { CredentialsModal, randomPassword } from "../../../components/CredentialsModal";
import { Avatar, Icon, Modal } from "../../../components/ui";
import { ROLE_LABEL, ROLE_ORDER, type Role } from "../../../lib/permissions";
import type { Member } from "../../../lib/types";
import { resizeImageFile } from "../../../lib/utils";

export function MemberFormModal({
  initial,
  onClose,
}: {
  initial: Member | null;
  onClose: () => void;
}) {
  const { data, createMember, updateMember, notify } = useApp();
  const isNew = initial === null;

  const [name, setName] = useState(initial?.name ?? "");
  const [birthPlace, setBirthPlace] = useState(initial?.birthPlace ?? "");
  const [birthDate, setBirthDate] = useState(initial?.birthDate ?? "");
  const [rank, setRank] = useState(initial?.rank ?? "");
  const [nta, setNta] = useState(initial?.nta ?? "");
  const [status, setStatus] = useState(initial?.memberStatus ?? "Aktif");
  const [photo, setPhoto] = useState<string | null>(initial?.photo ?? null);
  const [photoBusy, setPhotoBusy] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("anggota");
  const [bidangId, setBidangId] = useState<string>(data.bidang[0]?.id ?? "");
  const needsBidang = role === "ketua_bidang" || role === "anggota";
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<{ name: string; email: string; password: string } | null>(null);

  const handlePhoto = async (file: File | null) => {
    if (!file) return;
    setPhotoBusy(true);
    try {
      const dataUrl = await resizeImageFile(file);
      setPhoto(dataUrl);
    } catch (caught) {
      notify(caught instanceof Error ? caught.message : "Foto gagal diproses.", "error");
    } finally {
      setPhotoBusy(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Nama lengkap wajib diisi.");
      return;
    }

    const base = {
      name: name.trim(),
      birthPlace: birthPlace.trim(),
      birthDate,
      rank: rank.trim(),
      nta: nta.trim(),
      memberStatus: status.trim() || "-",
      photo,
    };

    if (!isNew) {
      setSaving(true);
      const ok = await updateMember(initial.id, base);
      setSaving(false);
      if (ok) {
        notify("Data anggota diperbarui.", "ok");
        onClose();
      }
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Email akun belum valid. Contoh: nama@organisasi.id");
      return;
    }
    if (password.length < 8) {
      setError("Kata sandi awal minimal 8 karakter.");
      return;
    }
    if (needsBidang && !bidangId) {
      setError("Pilih bidang. Setiap anggota dan Ketua Bidang wajib punya satu bidang.");
      return;
    }

    setSaving(true);
    const ok = await createMember({
      ...base,
      memberStatus: status.trim() || "Aktif",
      role,
      bidangId: needsBidang ? bidangId : null,
      email: cleanEmail,
      password,
    });
    setSaving(false);
    if (ok) setCreated({ name: name.trim(), email: cleanEmail, password });
  };

  if (created) {
    return <CredentialsModal name={created.name} email={created.email} password={created.password} onClose={onClose} />;
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={isNew ? "Tambah Anggota" : "Ubah Data Anggota"}
      subtitle={
        isNew
          ? "Hanya Admin yang dapat menambah anggota. Akun login dibuat sekaligus."
          : "Email dan peran diatur di bagian Akun & Peran Pengguna."
      }
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="form-section-title">Data Anggota</div>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="member-name">
              Nama lengkap <span className="req">*</span>
            </label>
            <input
              id="member-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Alya Zahra"
            />
          </div>
          <div className="field">
            <label htmlFor="member-birth-place">Tempat lahir</label>
            <input
              id="member-birth-place"
              type="text"
              value={birthPlace}
              onChange={(event) => setBirthPlace(event.target.value)}
              placeholder="Contoh: Jakarta"
            />
          </div>
          <div className="field">
            <label htmlFor="member-birth-date">Tanggal lahir</label>
            <input
              id="member-birth-date"
              type="date"
              value={birthDate}
              onChange={(event) => setBirthDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="member-rank">Pangkat</label>
            <input
              id="member-rank"
              type="text"
              list="rank-options"
              value={rank}
              onChange={(event) => setRank(event.target.value)}
              placeholder="Contoh: Anggota"
            />
          </div>
          <div className="field">
            <label htmlFor="member-nta">NTA</label>
            <input
              id="member-nta"
              type="text"
              value={nta}
              onChange={(event) => setNta(event.target.value)}
              placeholder="Contoh: DKC-016"
            />
          </div>
          <div className="field full">
            <label htmlFor="member-status">Status kepengurusan</label>
            <input
              id="member-status"
              type="text"
              list="status-options"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              placeholder="Contoh: Aktif"
            />
            <span className="form-hint">Teks bebas. Contoh: Aktif, Tidak Aktif, Cuti.</span>
          </div>
          <div className="field full">
            <span className="field-label">Foto anggota (opsional)</span>
            <div className="photo-picker">
              <Avatar name={name || "Anggota"} photo={photo} size={64} />
              <div className="photo-actions">
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <input
                    id="member-photo"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      event.target.value = "";
                      void handlePhoto(file);
                    }}
                  />
                  <label htmlFor="member-photo" className="btn btn-outline btn-sm">
                    <Icon name="image" size={14} />
                    {photoBusy ? "Memproses..." : photo ? "Ganti foto" : "Pilih foto"}
                  </label>
                  {photo ? (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => setPhoto(null)}
                    >
                      Hapus foto
                    </button>
                  ) : null}
                </div>
                <span className="form-hint">Foto diperkecil otomatis untuk avatar.</span>
              </div>
            </div>
          </div>
        </div>

        {isNew ? (
          <>
            <div className="form-section-title">Akun Login</div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="member-email">
                  Email <span className="req">*</span>
                </label>
                <input
                  id="member-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nama@organisasi.id"
                />
              </div>
              <div className="field">
                <label htmlFor="member-password">
                  Kata sandi awal <span className="req">*</span>
                </label>
                <input
                  id="member-password"
                  type="text"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Minimal 8 karakter"
                />
                <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 6 }} onClick={() => setPassword(randomPassword())}>
                  <Icon name="key" size={13} />
                  Buat otomatis
                </button>
              </div>
              <div className={`field ${needsBidang ? "" : "full"}`}>
                <label htmlFor="member-role">Peran</label>
                <select
                  id="member-role"
                  value={role}
                  onChange={(event) => setRole(event.target.value as Role)}
                >
                  {ROLE_ORDER.map((item) => (
                    <option key={item} value={item}>
                      {ROLE_LABEL[item]}
                    </option>
                  ))}
                </select>
              </div>
              {needsBidang ? (
                <div className="field">
                  <label htmlFor="member-bidang">Bidang <span className="req">*</span></label>
                  {data.bidang.length > 0 ? (
                    <select
                      id="member-bidang"
                      value={bidangId}
                      onChange={(event) => setBidangId(event.target.value)}
                    >
                      {data.bidang.map((bidang) => (
                        <option key={bidang.id} value={bidang.id}>
                          {bidang.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="form-hint">
                      Belum ada bidang. Admin menambah bidang di menu Bidang dulu.
                    </span>
                  )}
                </div>
              ) : null}
            </div>
            <p className="form-hint" style={{ marginTop: 12 }}>
              Anggota memakai email dan kata sandi ini untuk masuk. Sandi hanya bisa diganti oleh Admin (menu Akun & Peran).
            </p>
          </>
        ) : null}

        <datalist id="rank-options">
          <option value="Pengurus Inti" />
          <option value="Pengurus Bidang" />
          <option value="Anggota" />
        </datalist>
        <datalist id="status-options">
          <option value="Aktif" />
          <option value="Tidak Aktif" />
          <option value="Cuti" />
        </datalist>

        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Icon name="check" size={15} />
            {saving ? "Menyimpan..." : isNew ? "Tambah Anggota" : "Simpan Perubahan"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
