"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import { ConfirmModal, EmptyState, Icon, Modal } from "../../../components/ui";
import { canEdit } from "../../../lib/permissions";
import type { Bidang } from "../../../lib/types";

const BIDANG_COLORS = ["#5b4bdb", "#0d9488", "#2563eb", "#d97706", "#db2777", "#0891b2", "#65a30d", "#7c3aed"];

export default function BidangPage() {
  const { data, currentUser, deleteBidang, notify } = useApp();
  const [editor, setEditor] = useState<{ bidang: Bidang | null } | null>(null);
  const [toDelete, setToDelete] = useState<Bidang | null>(null);
  if (!currentUser) return null;
  const admin = canEdit(currentUser.role, "bidang");

  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Bidang</h1>
          <p>Pilih bidang untuk melihat program kerja, agenda, dan dokumennya. Semua anggota dapat melihat semua bidang.</p>
        </div>
        {admin ? (
          <div className="page-actions">
            <button type="button" className="btn btn-primary" onClick={() => setEditor({ bidang: null })}>
              <Icon name="plus" size={16} />
              Tambah Bidang
            </button>
          </div>
        ) : null}
      </div>

      {data.bidang.length === 0 ? (
        <div className="card">
          <EmptyState icon="layers" title="Belum ada bidang" text={admin ? "Tambahkan bidang pertama." : "Minta Admin menambahkan bidang."} />
        </div>
      ) : (
        <div className="bidang-grid">
          {data.bidang.map((bidang) => {
            const ketua = data.members.find((m) => m.role === "ketua_bidang" && m.bidangId === bidang.id);
            const anggota = data.members.filter((m) => m.bidangId === bidang.id).length;
            const programs = data.programs.filter((p) => p.bidangId === bidang.id).length;
            const agendas = data.agendas.filter((a) => a.bidangId === bidang.id).length;
            const docs = data.bidangDocs.filter((d) => d.bidangId === bidang.id).length;
            return (
              <article className="bidang-card" key={bidang.id} style={{ borderTopColor: bidang.color }}>
                <div className="bidang-card-top">
                  <h2>
                    <span className="bidang-dot" style={{ background: bidang.color }} />
                    {bidang.name}
                  </h2>
                  {admin ? (
                    <div className="row-actions">
                      <button type="button" className="icon-btn" aria-label={`Ubah bidang ${bidang.name}`} onClick={() => setEditor({ bidang })}>
                        <Icon name="edit" size={15} />
                      </button>
                      <button type="button" className="icon-btn danger" aria-label={`Hapus bidang ${bidang.name}`} onClick={() => setToDelete(bidang)}>
                        <Icon name="trash" size={15} />
                      </button>
                    </div>
                  ) : null}
                </div>
                <p className="cell-sub">Ketua Bidang: {ketua ? ketua.name : "belum ada"}</p>
                <div className="bidang-stats">
                  <span><strong>{anggota}</strong> anggota</span>
                  <span><strong>{programs}</strong> program</span>
                  <span><strong>{agendas}</strong> agenda</span>
                  <span><strong>{docs}</strong> dokumen</span>
                </div>
                <Link href={`/bidang/${bidang.id}`} className="btn btn-soft btn-sm">
                  Buka bidang
                  <Icon name="chevronRight" size={14} />
                </Link>
              </article>
            );
          })}
        </div>
      )}

      {editor ? <BidangForm initial={editor.bidang} onClose={() => setEditor(null)} /> : null}

      <ConfirmModal
        open={toDelete !== null}
        title="Hapus bidang?"
        message={toDelete ? `Bidang "${toDelete.name}" akan dihapus. Bidang yang masih punya anggota, program, agenda, atau dokumen tidak bisa dihapus.` : ""}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          if (await deleteBidang(toDelete.id)) notify("Bidang dihapus.", "ok");
        }}
      />
    </div>
  );
}

function BidangForm({ initial, onClose }: { initial: Bidang | null; onClose: () => void }) {
  const { data, addBidang, updateBidang, notify } = useApp();
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? BIDANG_COLORS[data.bidang.length % BIDANG_COLORS.length]);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) return setError("Nama bidang wajib diisi.");
    if (data.bidang.some((b) => b.id !== initial?.id && b.name.toLowerCase() === clean.toLowerCase())) return setError("Nama bidang sudah ada.");
    const ok = initial ? await updateBidang(initial.id, clean, color) : await addBidang(clean, color);
    if (!ok) return;
    notify(initial ? "Bidang diperbarui." : `Bidang ${clean} ditambahkan.`, "ok");
    onClose();
  };

  return (
    <Modal open onClose={onClose} title={initial ? "Ubah Bidang" : "Tambah Bidang"} size="sm">
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="bidang-name">Nama bidang</label>
          <input id="bidang-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Hubungan Masyarakat" />
        </div>
        <div className="field">
          <span className="field-label">Warna</span>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {BIDANG_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Warna ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                style={{ width: 28, height: 28, borderRadius: "50%", background: c, border: color === c ? "3px solid #1d1a36" : "2px solid #fff", boxShadow: "0 0 0 1px #d9d4ee", cursor: "pointer" }}
              />
            ))}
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
