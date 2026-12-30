"use client";

import { useApp } from "../../../components/AppProvider";
import { AgendaList } from "../../../components/AgendaList";
import { Icon } from "../../../components/ui";
import { canEdit } from "../../../lib/permissions";

export default function AgendaPage() {
  const { currentUser } = useApp();
  if (!currentUser) return null;
  const canEditThis = canEdit(currentUser.role, "agenda");
  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Agenda</h1>
          <p>Agenda organisasi: rapat, audiensi, undangan, dan kegiatan lain beserta utusannya. Agenda tiap bidang ada di menu Bidang.</p>
        </div>
      </div>
      {!canEditThis ? (
        <div className="notice">
          <Icon name="info" size={16} />
          <span>Agenda organisasi hanya dapat diubah oleh Admin, Ketua, Wakil Ketua, dan Sekretaris.</span>
        </div>
      ) : null}
      <div className="card">
        <AgendaList bidangId={null} canEditThis={canEditThis} />
      </div>
    </div>
  );
}
