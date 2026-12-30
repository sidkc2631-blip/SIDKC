// Rekap surat masuk / surat keluar / nota dinas ke Excel.
import { formatDate } from "./config";
import type { Letter, LetterKind } from "./types";

const TITLE: Record<LetterKind, string> = {
  masuk: "Rekap Surat Masuk",
  keluar: "Rekap Surat Keluar",
  nota: "Rekap Nota Dinas",
};

export async function exportLettersExcel(kind: LetterKind, rows: Letter[], periodLabel: string) {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(TITLE[kind].replace("Rekap ", ""));
  sheet.columns = [{ width: 6 }, { width: 28 }, { width: 16 }, ...(kind === "masuk" ? [{ width: 16 }] : []), { width: 30 }, { width: 46 }];
  sheet.addRow([TITLE[kind]]).font = { bold: true, size: 14 };
  sheet.addRow([`Periode: ${periodLabel}`]);
  sheet.addRow([]);
  const head = ["No", "Nomor", "Tanggal", ...(kind === "masuk" ? ["Diterima"] : []), kind === "masuk" ? "Pengirim" : "Tujuan", "Perihal"];
  const header = sheet.addRow(head);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF5B4BDB" } };
  });
  [...rows]
    .sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number))
    .forEach((letter, index) => {
      sheet.addRow([
        index + 1,
        letter.number,
        formatDate(letter.date, "short"),
        ...(kind === "masuk" ? [letter.receivedDate ? formatDate(letter.receivedDate, "short") : "-"] : []),
        letter.party,
        letter.subject,
      ]);
    });
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${TITLE[kind]} ${periodLabel}.xlsx`.replace(/[^\w.\- ]+/g, "");
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
