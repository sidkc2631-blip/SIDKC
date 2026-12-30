# Sistem Informasi Organisasi (SI DKC)

Aplikasi web manajemen organisasi: anggota & struktur, program kerja, bidang (program, agenda, dokumen),
agenda, keuangan, materi, surat & template, riwayat perubahan.

**Mulai dari berkas `PANDUAN.md`.** Semua langkah pemasangan ada di sana, satu per satu.

## Susunan layanan

| Bagian | Layanan | Dikelola di |
|---|---|---|
| Kode aplikasi | GitHub → Vercel (otomatis tayang tiap `git push`) | VSCode |
| Database + login | Supabase (Postgres, Auth, Storage, RLS) | folder `supabase/` (SQL) |
| File ≤ 1 MB | Supabase Storage (bucket `berkas`, privat) | |
| File > 1 MB | Google Drive milik Anda (OAuth) | `src/lib/server/drive.ts` |
| Tugas harian + cadangan mingguan | Vercel Cron → `/api/cron/daily` | `vercel.json` |

## Peta kode (supaya mudah mengganti layanan)

| Mau mengubah… | Buka… |
|---|---|
| Alamat Supabase, ID folder Drive, nama organisasi, label periode, batas ukuran file | `src/lib/config.ts` |
| Siapa boleh apa (tampilan) | `src/lib/permissions.ts` |
| Siapa boleh apa (penjaga di database, **harus cocok dengan baris di atas**) | `supabase/03_keamanan_rls.sql` |
| Cara aplikasi membaca/menulis data (satu-satunya tempat yang tahu nama tabel) | `src/lib/db.ts`, `src/components/AppProvider.tsx` |
| Cara menyimpan file | `src/lib/files.ts` (browser), `src/lib/server/drive.ts` + `src/app/api/files/*` (server) |
| Pembuatan akun, reset sandi, hapus akun | `src/app/api/admin/*` |
| Cron dan cadangan | `src/app/api/cron/daily/route.ts`, `vercel.json` |
| Singkatan nomor surat (DKC) | tabel `app_settings` di Supabase (lihat PANDUAN) |

## Hak akses ringkas

| Peran | Ubah data |
|---|---|
| Admin | Semua. Satu-satunya yang membuat akun, mengatur peran, bidang, sandi, serta menambah/mengubah/menghapus bidang. Satu-satunya yang melihat Riwayat Perubahan. |
| Ketua, Wakil Ketua | Program kerja organisasi; dashboard, agenda organisasi, materi, surat & template |
| Sekretaris | Dashboard, agenda organisasi, materi, surat & template |
| Bendahara | Keuangan, termasuk ekspor Excel/PDF (bersama Admin) |
| Ketua Bidang | Program, agenda, dokumen **bidangnya sendiri** (bersama Admin) |
| Anggota (dan semua peran lain) | Foto dan tempat/tanggal lahir **sendiri**. Data anggota lain hanya bisa dilihat; yang mengubahnya hanya Admin |

Surat & Template hanya tampil untuk Admin, Ketua, Wakil Ketua, Sekretaris. Keuangan terlihat oleh semua peran, tetapi ekspor hanya untuk Admin dan Bendahara.

## Menjalankan di komputer sendiri (opsional)

```bash
npm install
npm run dev      # buka http://localhost:3000
```

Untuk pembuatan akun dan unggah Drive saat lokal, buat berkas `.env.local` berisi variabel yang sama
dengan yang diisi di Vercel (lihat PANDUAN bagian 6). Berkas itu tidak pernah ikut ke GitHub.
