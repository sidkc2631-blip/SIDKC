"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AgendaList } from "../../../../components/AgendaList";
import { useApp } from "../../../../components/AppProvider";
import { BidangDocs } from "../../../../components/BidangDocs";
import { ProgramList } from "../../../../components/ProgramList";
import { EmptyState, Icon, type IconName } from "../../../../components/ui";
import { canEditBidangContent } from "../../../../lib/permissions";

type Tab = "program" | "agenda" | "dokumen";

export default function BidangDetailPage() {
  const params = useParams<{ id: string }>();
  const { data, currentUser } = useApp();
  const [tab, setTab] = useState<Tab>("program");
  if (!currentUser) return null;
  const rawId = params?.id;
  const id = Array.isArray(rawId) ? rawId[0] ?? "" : rawId ?? "";
  const bidang = data.bidang.find((b) => b.id === id);

  if (!bidang) {
    return (
      <div className="stack">
        <Link href="/bidang" className="back-link">
          <Icon name="arrowLeft" size={15} />
          Kembali ke Bidang
        </Link>
        <div className="card">
          <EmptyState icon="layers" title="Bidang tidak ditemukan" text="Bidang mungkin sudah dihapus." />
        </div>
      </div>
    );
  }

  const canEditThis = canEditBidangContent(currentUser, bidang.id);
  const ketua = data.members.find((m) => m.role === "ketua_bidang" && m.bidangId === bidang.id);
  const counts = {
    program: data.programs.filter((p) => p.bidangId === bidang.id).length,
    agenda: data.agendas.filter((a) => a.bidangId === bidang.id).length,
    dokumen: data.bidangDocs.filter((d) => d.bidangId === bidang.id).length,
  };
  const tabs: { key: Tab; label: string; icon: IconName }[] = [
    { key: "program", label: "Program Kerja", icon: "target" },
    { key: "agenda", label: "Agenda", icon: "calendar" },
    { key: "dokumen", label: "Dokumen", icon: "folder" },
  ];

  return (
    <div className="stack">
      <Link href="/bidang" className="back-link">
        <Icon name="arrowLeft" size={15} />
        Kembali ke Bidang
      </Link>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>
            <span className="bidang-dot" style={{ background: bidang.color, width: 14, height: 14 }} /> {bidang.name}
          </h1>
          <p>Ketua Bidang: {ketua ? ketua.name : "belum ada"}</p>
        </div>
      </div>

      {!canEditThis ? (
        <div className="notice">
          <Icon name="info" size={16} />
          <span>Isi bidang ini hanya dapat diubah oleh Admin dan Ketua Bidang {bidang.name}.</span>
        </div>
      ) : null}

      <div className="tabs" role="tablist" aria-label="Isi bidang">
        {tabs.map((item) => (
          <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} className={`tab ${tab === item.key ? "active" : ""}`} onClick={() => setTab(item.key)}>
            <Icon name={item.icon} size={16} />
            {item.label}
            <span className="tab-count">{counts[item.key]}</span>
          </button>
        ))}
      </div>

      <div className="card">
        {tab === "program" ? (
          <ProgramList bidangId={bidang.id} canEditThis={canEditThis} accent={bidang.color} emptyHint={`Bidang ${bidang.name} belum memiliki program kerja.`} />
        ) : tab === "agenda" ? (
          <AgendaList bidangId={bidang.id} canEditThis={canEditThis} />
        ) : (
          <BidangDocs bidangId={bidang.id} canEditThis={canEditThis} />
        )}
      </div>
    </div>
  );
}
