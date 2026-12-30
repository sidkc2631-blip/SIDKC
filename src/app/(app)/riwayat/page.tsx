"use client";

import { useEffect, useState } from "react";
import { useApp } from "../../../components/AppProvider";
import { Badge, EmptyState, Icon } from "../../../components/ui";
import { formatDateTime } from "../../../lib/config";

export default function RiwayatPage() {
  const { data, currentUser, reload } = useApp();
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("all");
  const [year, setYear] = useState("all");

  useEffect(() => {
    reload(["logs"]);
  }, [reload]);

  if (!currentUser || currentUser.role !== "admin") return null;

  const areas = Array.from(new Set(data.logs.map((log) => log.area))).sort();
  const years = Array.from(new Set(data.logs.map((log) => log.at.slice(0, 4)))).sort().reverse();
  const keyword = search.trim().toLowerCase();
  const rows = data.logs.filter(
    (log) =>
      (area === "all" || log.area === area) &&
      (year === "all" || log.at.startsWith(year)) &&
      (!keyword || [log.actor, log.action, log.detail, log.area].join(" ").toLowerCase().includes(keyword))
  );

  return (
    <div className="stack">
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Riwayat Perubahan</h1>
          <p>
            Catatan siapa melakukan apa dan kapan: keuangan, status program kerja, bidang, nomor surat yang dihapus, serta pembuatan, penghapusan, dan perubahan peran akun. Hanya Admin yang dapat melihat halaman ini, dan catatan tidak bisa diubah atau dihapus dari aplikasi.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search-box">
            <Icon name="search" size={16} />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, tindakan, atau rincian..." aria-label="Cari riwayat" />
          </div>
          <select value={area} onChange={(event) => setArea(event.target.value)} aria-label="Filter bagian">
            <option value="all">Semua bagian</option>
            {areas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select value={year} onChange={(event) => setYear(event.target.value)} aria-label="Filter tahun">
            <option value="all">Semua tahun</option>
            {years.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <span className="result-count toolbar-end">{rows.length} catatan</span>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon="history" title="Belum ada catatan" text="Perubahan penting akan tercatat di sini secara otomatis." />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Pelaku</th>
                  <th>Bagian</th>
                  <th>Tindakan</th>
                  <th>Rincian</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((log) => (
                  <tr key={log.id}>
                    <td data-label="Waktu" className="cell-nowrap">{formatDateTime(log.at)}</td>
                    <td data-label="Pelaku">{log.actor}</td>
                    <td data-label="Bagian"><Badge tone="indigo">{log.area}</Badge></td>
                    <td data-label="Tindakan">{log.action}</td>
                    <td data-label="Rincian">{log.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
