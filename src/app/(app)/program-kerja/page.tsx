"use client";

import { useApp } from "../../../components/AppProvider";
import { ProgramList } from "../../../components/ProgramList";
import { Icon } from "../../../components/ui";
import { canEdit } from "../../../lib/permissions";

export default function ProgramKerjaPage() {
  const { currentUser } = useApp();
  if (!currentUser) return null;
  const canEditThis = canEdit(currentUser.role, "program");

  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Program Kerja</h1>
          <p>
            Program kerja organisasi. Program kerja tiap bidang ada di menu Bidang. Program tahunan
            punya penanggung jawab, anggaran, dan laporan; program biasa hanya berisi teks.
          </p>
        </div>
      </div>

      {!canEditThis ? (
        <div className="notice">
          <Icon name="info" size={16} />
          <span>Program kerja organisasi hanya dapat diubah oleh Admin, Ketua, dan Wakil Ketua.</span>
        </div>
      ) : null}

      <div className="card">
        <ProgramList
          bidangId={null}
          canEditThis={canEditThis}
          emptyHint="Admin, Ketua, atau Wakil Ketua dapat menambahkan program kerja pertama."
        />
      </div>
    </div>
  );
}
