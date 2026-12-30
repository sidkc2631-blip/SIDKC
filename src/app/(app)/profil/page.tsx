"use client";

import { useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import { Avatar, Badge, Icon } from "../../../components/ui";
import { roleLabel } from "../../../lib/permissions";
import { resizeImageFile } from "../../../lib/utils";

export default function ProfilPage() {
  const { currentUser, bidangName, updateMember, notify } = useApp();
  const [birthPlace, setBirthPlace] = useState(currentUser?.birthPlace ?? "");
  const [birthDate, setBirthDate] = useState(currentUser?.birthDate ?? "");
  const [busy, setBusy] = useState(false);

  if (!currentUser) return null;

  const saveBirth = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const ok = await updateMember(currentUser.id, { birthPlace, birthDate });
    setBusy(false);
    if (ok) notify("Data diri diperbarui.", "ok");
  };

  const changePhoto = async (file: File | null) => {
    if (!file) return;
    try {
      const photo = await resizeImageFile(file);
      if (await updateMember(currentUser.id, { photo })) notify("Foto diperbarui.", "ok");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Foto gagal diproses.", "error");
    }
  };

  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Profil Saya</h1>
          <p>Anda dapat mengubah foto serta tempat dan tanggal lahir sendiri. Data lain, peran, dan kata sandi diatur oleh pengurus atau Admin.</p>
        </div>
      </div>

      <section className="card">
        <div className="person" style={{ gap: 16, marginBottom: 18 }}>
          <Avatar name={currentUser.name} photo={currentUser.photo} size={72} />
          <div>
            <h2 style={{ margin: 0 }}>{currentUser.name}</h2>
            <div className="cell-muted">{currentUser.email}</div>
            <div style={{ marginTop: 6, display: "flex", gap: 6, flexWrap: "wrap" }}>
              <Badge tone="indigo">{roleLabel(currentUser.role)}</Badge>
              {currentUser.bidangId ? <Badge tone="gray">{bidangName(currentUser.bidangId)}</Badge> : null}
            </div>
          </div>
        </div>

        <div className="photo-actions" style={{ marginBottom: 20 }}>
          <input id="profil-foto" type="file" accept="image/*" className="sr-only" onChange={(event) => { const file = event.target.files?.[0] ?? null; event.target.value = ""; void changePhoto(file); }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label htmlFor="profil-foto" className="btn btn-outline btn-sm">
              <Icon name="image" size={14} />
              {currentUser.photo ? "Ganti foto" : "Pilih foto"}
            </label>
            {currentUser.photo ? (
              <button type="button" className="btn btn-danger btn-sm" onClick={async () => { if (await updateMember(currentUser.id, { photo: null })) notify("Foto dihapus.", "ok"); }}>
                Hapus foto
              </button>
            ) : null}
          </div>
        </div>

        <form onSubmit={saveBirth} noValidate>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pf-place">Tempat lahir</label>
              <input id="pf-place" value={birthPlace} onChange={(event) => setBirthPlace(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pf-date">Tanggal lahir</label>
              <input id="pf-date" type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)} />
            </div>
            <div className="field">
              <label>Pangkat</label>
              <input value={currentUser.rank || "-"} disabled />
            </div>
            <div className="field">
              <label>NTA</label>
              <input value={currentUser.nta || "-"} disabled />
            </div>
            <div className="field full">
              <label>Status kepengurusan</label>
              <input value={currentUser.memberStatus || "-"} disabled />
            </div>
          </div>
          <div className="form-actions end">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <Icon name="check" size={15} />
              {busy ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
