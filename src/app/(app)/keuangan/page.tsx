"use client";

import { useState, type FormEvent } from "react";
import { useApp } from "../../../components/AppProvider";
import {
  Badge,
  ConfirmModal,
  EmptyState,
  FilePicker,
  FileTile,
  Icon,
  Modal,
} from "../../../components/ui";
import {
  formatBytes,
  formatDate,
  formatMonthKey,
  formatRupiah,
  monthKeyOf,
  todayISO,
} from "../../../lib/config";
import { canEdit, canExportFinance } from "../../../lib/permissions";
import { buildReport, exportExcel, exportPdf } from "../../../lib/exportFinance";
import type { StoredFile, Transaction, TransactionType } from "../../../lib/types";

interface RecapRow {
  type: TransactionType;
  category: string;
  total: number;
  count: number;
}

export default function KeuanganPage() {
  const { data, currentUser, deleteTransaction, notify, openFile } = useApp();
  const [year, setYear] = useState<string>("all");
  const [month, setMonth] = useState<string>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [exporting, setExporting] = useState(false);
  const [editor, setEditor] = useState<Transaction | "new" | null>(null);
  const [toDelete, setToDelete] = useState<Transaction | null>(null);
  const [notaView, setNotaView] = useState<Transaction | null>(null);

  if (!currentUser) return null;

  const canEditFinance = canEdit(currentUser.role, "keuangan");

  const years = Array.from(new Set(data.transactions.map((trx) => trx.date.slice(0, 4)))).sort((x, y) => y.localeCompare(x));
  const months = Array.from(new Set(data.transactions.map((trx) => monthKeyOf(trx.date))))
    .filter((key) => year === "all" || key.startsWith(year))
    .sort((x, y) => y.localeCompare(x));
  const customRange = Boolean(from || to);

  const filtered = data.transactions
    .filter((trx) => {
      if (customRange) return (!from || trx.date >= from) && (!to || trx.date <= to);
      if (year !== "all" && !trx.date.startsWith(year)) return false;
      return month === "all" || monthKeyOf(trx.date) === month;
    })
    .sort((x, y) => y.date.localeCompare(x.date) || y.createdAt.localeCompare(x.createdAt));

  // Saldo kas berjalan terus tanpa reset: dihitung dari seluruh riwayat.
  const saldoKeseluruhan = data.transactions.reduce(
    (sum, trx) => sum + (trx.type === "masuk" ? trx.amount : -trx.amount),
    0
  );

  const totalIn = filtered
    .filter((trx) => trx.type === "masuk")
    .reduce((sum, trx) => sum + trx.amount, 0);
  const totalOut = filtered
    .filter((trx) => trx.type === "keluar")
    .reduce((sum, trx) => sum + trx.amount, 0);
  const countIn = filtered.filter((trx) => trx.type === "masuk").length;
  const countOut = filtered.filter((trx) => trx.type === "keluar").length;

  const recapMap = new Map<string, RecapRow>();
  for (const trx of filtered) {
    const key = `${trx.type}|${trx.category}`;
    const existing = recapMap.get(key);
    if (existing) {
      existing.total += trx.amount;
      existing.count += 1;
    } else {
      recapMap.set(key, {
        type: trx.type,
        category: trx.category || "Tanpa kategori",
        total: trx.amount,
        count: 1,
      });
    }
  }
  const recap = Array.from(recapMap.values()).sort((a, b) => b.total - a.total);
  const maxRecap = recap.reduce((max, row) => Math.max(max, row.total), 1);

  const periodLabel = customRange
    ? `${from ? formatDate(from, "short") : "awal"} – ${to ? formatDate(to, "short") : "sekarang"}`
    : month !== "all"
      ? formatMonthKey(month)
      : year !== "all"
        ? `Tahun ${year}`
        : "Semua waktu";

  const doExport = async (kind: "xlsx" | "pdf") => {
    setExporting(true);
    try {
      let reportFrom = from;
      let reportTo = to;
      if (!customRange) {
        if (month !== "all") {
          const [y, m] = month.split("-").map(Number);
          reportFrom = `${month}-01`;
          reportTo = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
        } else if (year !== "all") {
          reportFrom = `${year}-01-01`;
          reportTo = `${year}-12-31`;
        }
      }
      const report = buildReport(data.transactions, reportFrom, reportTo, periodLabel);
      const name = `Keuangan ${periodLabel}`.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-");
      if (kind === "xlsx") await exportExcel(report, name);
      else await exportPdf(report, name);
    } catch {
      notify("Ekspor gagal. Coba lagi.", "error");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Keuangan</h1>
          <p>
            Catatan uang masuk, uang keluar, saldo kas, rekap kategori, dan nota transaksi
            organisasi.
          </p>
        </div>
        <div className="page-actions">
          {canEditFinance ? (
            <button type="button" className="btn btn-primary" onClick={() => setEditor("new")}>
              <Icon name="plus" size={16} />
              Catat Transaksi
            </button>
          ) : null}
        </div>
      </div>

      <div className="fin-filter">
        <div className="fin-filter-left">
          <label htmlFor="year-filter">Tahun</label>
          <select id="year-filter" value={year} disabled={customRange} onChange={(event) => { setYear(event.target.value); setMonth("all"); }}>
            <option value="all">Semua</option>
            {years.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
          </select>
          <label htmlFor="month-filter">Bulan</label>
          <select id="month-filter" value={month} disabled={customRange} onChange={(event) => setMonth(event.target.value)}>
            <option value="all">Semua</option>
            {months.map((key) => (
              <option key={key} value={key}>
                {formatMonthKey(key)}
              </option>
            ))}
          </select>
          <label htmlFor="from-date">Dari</label>
          <input id="from-date" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
          <label htmlFor="to-date">Sampai</label>
          <input id="to-date" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
          {customRange ? (
            <button type="button" className="btn btn-outline btn-sm" onClick={() => { setFrom(""); setTo(""); }}>
              Hapus rentang
            </button>
          ) : null}
        </div>
        <div className="fin-filter-left">
          <span className="result-count">
            {filtered.length} transaksi · {periodLabel}
          </span>
          {canExportFinance(currentUser.role) ? (
            <>
              <button type="button" className="btn btn-outline btn-sm" disabled={exporting} onClick={() => doExport("xlsx")}>
                <Icon name="download" size={14} />
                Excel
              </button>
              <button type="button" className="btn btn-outline btn-sm" disabled={exporting} onClick={() => doExport("pdf")}>
                <Icon name="download" size={14} />
                PDF
              </button>
            </>
          ) : null}
        </div>
      </div>

      <div className="money-grid">
        <div className="money-card saldo">
          <span className="money-icon">
            <Icon name="wallet" size={21} />
          </span>
          <div>
            <div className="m-label">Saldo Kas Saat Ini</div>
            <div className="m-value">{formatRupiah(saldoKeseluruhan)}</div>
            <div className="m-sub">Berjalan terus, tidak direset</div>
          </div>
        </div>
        <div className="money-card masuk">
          <span className="money-icon">
            <Icon name="arrowDownLeft" size={21} />
          </span>
          <div>
            <div className="m-label">Pemasukan</div>
            <div className="m-value">{formatRupiah(totalIn)}</div>
            <div className="m-sub">{countIn} transaksi masuk · {periodLabel}</div>
          </div>
        </div>
        <div className="money-card keluar">
          <span className="money-icon">
            <Icon name="arrowUpRight" size={21} />
          </span>
          <div>
            <div className="m-label">Pengeluaran</div>
            <div className="m-value">{formatRupiah(totalOut)}</div>
            <div className="m-sub">{countOut} transaksi keluar · {periodLabel}</div>
          </div>
        </div>
      </div>

      <div className="finance-grid">
        <section className="card">
          <div className="card-head">
            <div className="card-title">
              <span className="title-icon">
                <Icon name="clipboard" size={17} />
              </span>
              <div>
                <h2>Catatan Transaksi</h2>
                <div className="card-sub">Urut dari tanggal terbaru.</div>
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon="wallet"
              title="Belum ada transaksi"
              text={
                data.transactions.length === 0
                  ? "Catat pemasukan atau pengeluaran pertama untuk mulai mengisi buku kas."
                  : "Tidak ada transaksi pada periode ini. Pilih periode lain."
              }
            >
              {canEditFinance && data.transactions.length === 0 ? (
                <button type="button" className="btn btn-primary" onClick={() => setEditor("new")}>
                  <Icon name="plus" size={15} />
                  Catat Transaksi
                </button>
              ) : null}
            </EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Keterangan</th>
                    <th>Jenis</th>
                    <th>Jumlah</th>
                    {canEditFinance ? <th style={{ textAlign: "right" }}>Aksi</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((trx) => (
                    <tr key={trx.id}>
                      <td data-label="Tanggal" className="cell-nowrap">
                        {formatDate(trx.date, "short")}
                      </td>
                      <td data-label="Keterangan">
                        <div className="trx-desc">{trx.description}</div>
                        <div className="trx-tags">
                          <span className="cat-pill">{trx.category}</span>
                          {trx.receipts.length > 0 ? (
                            <button
                              type="button"
                              className="nota-link"
                              onClick={() => setNotaView(trx)}
                            >
                              <Icon name="paperclip" size={12} />
                              {trx.receipts.length} nota
                            </button>
                          ) : (
                            <span className="cell-muted">Tanpa nota</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Jenis">
                        <Badge tone={trx.type === "masuk" ? "green" : "red"}>
                          {trx.type === "masuk" ? "Masuk" : "Keluar"}
                        </Badge>
                      </td>
                      <td data-label="Jumlah" className="cell-nowrap">
                        <span className={trx.type === "masuk" ? "amount-in" : "amount-out"}>
                          {trx.type === "masuk" ? "+" : "−"}
                          {formatRupiah(trx.amount)}
                        </span>
                      </td>
                      {canEditFinance ? (
                        <td data-label="Aksi" className="cell-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Ubah transaksi"
                            aria-label={`Ubah transaksi ${trx.description}`}
                            onClick={() => setEditor(trx)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn danger"
                            title="Hapus transaksi"
                            aria-label={`Hapus transaksi ${trx.description}`}
                            onClick={() => setToDelete(trx)}
                          >
                            <Icon name="trash" size={16} />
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

        <section className="card">
          <div className="card-head">
            <div className="card-title">
              <span className="title-icon">
                <Icon name="layers" size={17} />
              </span>
              <div>
                <h2>Rekap per Kategori</h2>
                <div className="card-sub">{periodLabel}</div>
              </div>
            </div>
          </div>

          {recap.length === 0 ? (
            <div className="small-empty">Belum ada transaksi pada periode ini.</div>
          ) : (
            <div className="recap-list">
              {recap.map((row) => (
                <div key={`${row.type}-${row.category}`}>
                  <div className="recap-item-top">
                    <span className="recap-name">
                      <span className={`dot ${row.type === "masuk" ? "in" : "out"}`} />
                      {row.category}
                      <small className="cell-muted">
                        · {row.type === "masuk" ? "Masuk" : "Keluar"}
                      </small>
                    </span>
                    <span className={`recap-amount ${row.type === "masuk" ? "in" : "out"}`}>
                      {formatRupiah(row.total)}
                    </span>
                  </div>
                  <div className="recap-bar">
                    <span
                      className={row.type === "masuk" ? "in" : "out"}
                      style={{
                        width: `${Math.max(6, Math.round((row.total / maxRecap) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="recap-sub">{row.count} transaksi</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {editor ? (
        <TransactionModal
          key={editor === "new" ? "new" : editor.id}
          initial={editor === "new" ? null : editor}
          onClose={() => setEditor(null)}
        />
      ) : null}

      {notaView ? (
        <Modal
          open
          onClose={() => setNotaView(null)}
          title="Nota Transaksi"
          subtitle={`${notaView.description} · ${formatDate(notaView.date)}`}
        >
          {notaView.receipts.length === 0 ? (
            <div className="small-empty">Transaksi ini tidak memiliki nota.</div>
          ) : (
            <div className="file-list" style={{ marginTop: 0 }}>
              {notaView.receipts.map((file, index) => (
                <div className="file-row" key={`${file.name}-${index}`}>
                  <FileTile name={file.name} />
                  <div className="file-row-info">
                    <strong>{file.name}</strong>
                    <small>{formatBytes(file.size)}</small>
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => openFile(file)}
                  >
                    <Icon name="external" size={14} />
                    Buka
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="form-actions end">
            <button type="button" className="btn btn-outline" onClick={() => setNotaView(null)}>
              Tutup
            </button>
          </div>
        </Modal>
      ) : null}

      <ConfirmModal
        open={toDelete !== null}
        title="Hapus transaksi?"
        message={
          toDelete
            ? `"${toDelete.description}" sebesar ${formatRupiah(toDelete.amount)} akan dihapus dari catatan keuangan.`
            : ""
        }
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          const ok = await deleteTransaction(toDelete.id);
          if (ok) notify("Transaksi dihapus.", "ok");
          setToDelete(null);
        }}
      />
    </>
  );
}

function TransactionModal({
  initial,
  onClose,
}: {
  initial: Transaction | null;
  onClose: () => void;
}) {
  const { data, saveTransaction, notify } = useApp();
  const [type, setType] = useState<TransactionType>(initial?.type ?? "masuk");
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [category, setCategory] = useState(initial?.category ?? "");
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [receipts, setReceipts] = useState<StoredFile[]>(initial?.receipts ?? []);
  const [error, setError] = useState("");

  const suggestions = Array.from(
    new Set(data.transactions.map((trx) => trx.category).filter(Boolean))
  ).sort();
  const amountNumber = Number(amount || 0);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!date) {
      setError("Tanggal transaksi wajib diisi.");
      return;
    }
    if (!category.trim()) {
      setError("Kategori wajib diisi. Contoh: Konsumsi atau Iuran.");
      return;
    }
    if (amountNumber <= 0) {
      setError("Jumlah uang wajib lebih dari 0.");
      return;
    }
    if (!description.trim()) {
      setError("Keterangan transaksi wajib diisi.");
      return;
    }
    const ok = await saveTransaction(
      {
        date,
        type,
        amount: amountNumber,
        category: category.trim(),
        description: description.trim(),
        receipts,
      },
      initial?.id
    );
    if (!ok) return;
    notify(initial ? "Transaksi diperbarui." : "Transaksi dicatat.", "ok");
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? "Ubah Transaksi" : "Catat Transaksi"}
      subtitle="Catat uang masuk atau keluar beserta nota atau bukti transaksi."
      size="lg"
    >
      <form onSubmit={submit} noValidate>
        {error ? (
          <div className="form-error" role="alert">
            <Icon name="info" size={15} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="choice-grid">
          <label className={`choice ${type === "masuk" ? "active-green" : ""}`}>
            <input
              type="radio"
              name="trx-type"
              checked={type === "masuk"}
              onChange={() => setType("masuk")}
            />
            <strong>
              <Icon name="arrowDownLeft" size={15} />
              Uang Masuk
            </strong>
            <small>Iuran, dana kegiatan, sponsor, atau pemasukan lain.</small>
          </label>
          <label className={`choice ${type === "keluar" ? "active-red" : ""}`}>
            <input
              type="radio"
              name="trx-type"
              checked={type === "keluar"}
              onChange={() => setType("keluar")}
            />
            <strong>
              <Icon name="arrowUpRight" size={15} />
              Uang Keluar
            </strong>
            <small>Konsumsi, perlengkapan, transportasi, atau pengeluaran lain.</small>
          </label>
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="trx-date">
              Tanggal <span className="req">*</span>
            </label>
            <input
              id="trx-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="trx-amount">
              Jumlah <span className="req">*</span>
            </label>
            <div className="input-money">
              <span>Rp</span>
              <input
                id="trx-amount"
                type="text"
                inputMode="numeric"
                value={amount}
                onChange={(event) => setAmount(event.target.value.replace(/[^\d]/g, ""))}
                placeholder="0"
              />
            </div>
            <span className="form-hint">{formatRupiah(amountNumber)}</span>
          </div>
          <div className="field full">
            <label htmlFor="trx-category">
              Kategori <span className="req">*</span>
            </label>
            <input
              id="trx-category"
              type="text"
              list="category-options"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="Contoh: Konsumsi"
            />
            <span className="form-hint">
              Ketik kategori baru atau pilih kategori yang sudah pernah dipakai.
            </span>
          </div>
          <div className="field full">
            <label htmlFor="trx-desc">
              Keterangan <span className="req">*</span>
            </label>
            <textarea
              id="trx-desc"
              rows={2}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Contoh: Konsumsi rapat kerja pengurus"
            />
          </div>
          <div className="field full">
            <span className="field-label">Nota / bukti transaksi</span>
            <FilePicker
              files={receipts}
              onChange={setReceipts}
              label="Pilih nota atau bukti transaksi"
              hint="Bisa beberapa file foto atau PDF."
            />
          </div>
        </div>

        <datalist id="category-options">
          {suggestions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>

        <div className="form-actions end">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={15} />
            {initial ? "Simpan Perubahan" : "Catat Transaksi"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
