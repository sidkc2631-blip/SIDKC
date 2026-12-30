// Ekspor laporan keuangan ke Excel dan PDF (dijalankan di browser, pustaka dimuat saat dibutuhkan).
import { config, formatDate, formatRupiah } from "./config";
import type { Transaction } from "./types";

export interface FinanceReport {
  title: string; // contoh: "Laporan Keuangan 01 Jan 2026 – 31 Des 2026"
  periodLabel: string;
  opening: number; // saldo sebelum periode
  totalIn: number;
  totalOut: number;
  closing: number;
  rows: { date: string; description: string; category: string; masuk: number; keluar: number; saldo: number }[];
}

// from/to boleh kosong (artinya tanpa batas). Saldo berjalan dihitung dari seluruh riwayat.
export function buildReport(all: Transaction[], from: string, to: string, periodLabel: string): FinanceReport {
  const sorted = [...all].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  let balance = 0;
  let opening = 0;
  let totalIn = 0;
  let totalOut = 0;
  const rows: FinanceReport["rows"] = [];
  for (const trx of sorted) {
    const signed = trx.type === "masuk" ? trx.amount : -trx.amount;
    if (from && trx.date < from) {
      balance += signed;
      opening = balance;
      continue;
    }
    if (to && trx.date > to) continue;
    balance += signed;
    if (trx.type === "masuk") totalIn += trx.amount;
    else totalOut += trx.amount;
    rows.push({
      date: trx.date,
      description: trx.description,
      category: trx.category,
      masuk: trx.type === "masuk" ? trx.amount : 0,
      keluar: trx.type === "keluar" ? trx.amount : 0,
      saldo: balance,
    });
  }
  return {
    title: `Laporan Keuangan ${config.orgName}`,
    periodLabel,
    opening,
    totalIn,
    totalOut,
    closing: opening + totalIn - totalOut,
    rows,
  };
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function exportExcel(report: FinanceReport, filename: string) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Keuangan");
  sheet.columns = [
    { width: 14 },
    { width: 46 },
    { width: 20 },
    { width: 18 },
    { width: 18 },
    { width: 18 },
  ];
  sheet.addRow([report.title]).font = { bold: true, size: 14 };
  sheet.addRow([`Periode: ${report.periodLabel}`]);
  sheet.addRow([]);
  const summary: [string, number][] = [
    ["Saldo awal periode", report.opening],
    ["Total pemasukan", report.totalIn],
    ["Total pengeluaran", report.totalOut],
    ["Saldo akhir periode", report.closing],
  ];
  for (const [label, value] of summary) {
    const row = sheet.addRow([label, "", "", value]);
    row.getCell(1).font = { bold: true };
    row.getCell(4).numFmt = '"Rp"#,##0';
  }
  sheet.addRow([]);
  const header = sheet.addRow(["Tanggal", "Keterangan", "Kategori", "Masuk", "Keluar", "Saldo"]);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5B4BDB" } };
  });
  for (const r of report.rows) {
    const row = sheet.addRow([formatDate(r.date, "short"), r.description, r.category, r.masuk || null, r.keluar || null, r.saldo]);
    for (const col of [4, 5, 6]) row.getCell(col).numFmt = '"Rp"#,##0';
  }
  const buffer = await workbook.xlsx.writeBuffer();
  download(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `${filename}.xlsx`
  );
}

export async function exportPdf(report: FinanceReport, filename: string) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(15);
  doc.text(report.title, 40, 44);
  doc.setFontSize(10);
  doc.text(`Periode: ${report.periodLabel}`, 40, 62);
  autoTable(doc, {
    startY: 76,
    theme: "plain",
    styles: { fontSize: 9, cellPadding: 2 },
    body: [
      ["Saldo awal periode", formatRupiah(report.opening), "Total pemasukan", formatRupiah(report.totalIn)],
      ["Total pengeluaran", formatRupiah(report.totalOut), "Saldo akhir periode", formatRupiah(report.closing)],
    ],
    columnStyles: { 0: { fontStyle: "bold" }, 2: { fontStyle: "bold" } },
  });
  autoTable(doc, {
    startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12,
    head: [["Tanggal", "Keterangan", "Kategori", "Masuk", "Keluar", "Saldo"]],
    body: report.rows.map((r) => [
      formatDate(r.date, "short"),
      r.description,
      r.category,
      r.masuk ? formatRupiah(r.masuk) : "",
      r.keluar ? formatRupiah(r.keluar) : "",
      formatRupiah(r.saldo),
    ]),
    headStyles: { fillColor: [91, 75, 219] },
    styles: { fontSize: 8.5 },
    columnStyles: { 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
  });
  doc.save(`${filename}.pdf`);
}
