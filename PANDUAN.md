# PANDUAN PEMASANGAN — dari nol sampai bisa dipakai

Ikuti urutannya. Setiap langkah ada tandanya ✅ agar Anda tahu sudah benar.
Perkiraan waktu: 60–90 menit untuk pertama kali.

Yang dibutuhkan: akun GitHub, Vercel, Supabase (sudah ada), akun Gmail pribadi untuk Google Drive,
dan VSCode terpasang di komputer.

---

## 1. Supabase — database dan login

### 1.1 Jalankan SQL (4 berkas, **berurutan**)
1. Buka proyek Supabase Anda → menu kiri **SQL Editor** → **New query**.
2. Buka berkas `supabase/01_tabel.sql` di VSCode, **salin seluruh isinya**, tempel di SQL Editor, klik **Run**.
   ✅ Muncul "Success. No rows returned".
3. Ulangi dengan `02_fungsi_trigger.sql`, lalu `03_keamanan_rls.sql`. Jangan lompat urutan.
   Bila ada pesan merah, jangan lanjut; kirimkan pesannya ke Claude.

### 1.2 Matikan pendaftaran bebas (PENTING)
Menu kiri **Authentication** → **Sign In / Providers** (atau **Providers**) → bagian **Email** →
matikan **"Allow new users to sign up"** → **Save**.
Ini menutup pintu bagi orang luar. (Walaupun terbuka, database tetap menolak orang yang bukan anggota,
tetapi tutup juga di sini.)

### 1.3 Buat akun Admin pertama
1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Isi email Anda dan kata sandi (minimal 8 karakter). Centang **Auto Confirm User**. Klik **Create user**.
3. Buka `supabase/04_admin_pertama.sql`, ganti email dan nama pada baris `select ...` dengan milik Anda
   (email harus sama persis dengan langkah 2). Tempel di SQL Editor, **Run**.
   ✅ Hasilnya tertulis "Berhasil: … sekarang menjadi Admin."

### 1.4 Catat tiga nilai dari Supabase
Menu kiri **Project Settings** (ikon roda gigi) → **API**:
- **Project URL** → dipakai di langkah 4.
- **Publishable key** (kadang bernama *anon public*) → dipakai di langkah 4. Boleh publik.
- **Secret key** / **service_role** (tekan *Reveal*) → **RAHASIA**. Hanya ditempel di Vercel (langkah 6).
  Jangan ditulis di kode, jangan dikirim ke siapa pun.

---

## 2. Google Drive — penyimpanan file di atas 1 MB

File ≤ 1 MB masuk Supabase. Yang lebih besar masuk Google Drive Anda. Bila langkah ini dilewati,
aplikasi tetap jalan, tetapi file di atas 1 MB akan ditolak dengan pesan yang jelas.

### 2.1 Folder Drive
Di drive.google.com buat folder, misalnya **Arsip Organisasi**. Buka folder itu. Alamat di browser
berbentuk `https://drive.google.com/drive/folders/XXXXXXXX`. **XXXXXXXX itu ID folder** — catat.

### 2.2 Proyek Google Cloud
1. Buka console.cloud.google.com, masuk dengan Gmail yang sama dengan Drive.
2. Klik pemilih proyek di atas → **New Project** → nama bebas (mis. "SI Organisasi") → **Create**.
3. Menu ☰ → **APIs & Services** → **Library** → cari **Google Drive API** → **Enable**.

### 2.3 Layar persetujuan (OAuth consent screen)
1. **APIs & Services** → **OAuth consent screen** (atau **Google Auth Platform** → **Branding**).
2. User type **External** → isi nama aplikasi, email Anda di dua kolom email → simpan.
3. **PENTING:** bagian **Publishing status** ubah dari *Testing* menjadi **In production** (**Publish app**).
   Jika dibiarkan *Testing*, izin akses kedaluwarsa tiap 7 hari dan unggah Drive akan berhenti.
   Google akan menampilkan peringatan "belum diverifikasi" saat Anda menyetujui sendiri di langkah 2.5;
   itu wajar untuk aplikasi pribadi, klik **Advanced** → **Go to … (unsafe)**.

### 2.4 Client ID
1. **APIs & Services** → **Credentials** → **Create credentials** → **OAuth client ID**.
2. Application type **Web application**. Nama bebas.
3. **Authorized redirect URIs** → **Add URI** → isi persis: `https://developers.google.com/oauthplayground`
4. **Create**. Catat **Client ID** dan **Client secret**.

### 2.5 Mengambil Refresh Token
1. Buka developers.google.com/oauthplayground
2. Klik ikon roda gigi (kanan atas) → centang **Use your own OAuth credentials** → isi Client ID dan Client secret → tutup.
3. Di kotak kiri **"Input your own scopes"** ketik `https://www.googleapis.com/auth/drive` → **Authorize APIs**.
4. Pilih akun Gmail Anda → (peringatan belum diverifikasi: **Advanced** → **Go to … (unsafe)**) → **Continue/Allow**.
5. Kembali ke Playground → **Exchange authorization code for tokens**.
6. Salin nilai **Refresh token**. ✅ Anda sekarang punya 3 rahasia Google: Client ID, Client secret, Refresh token.

> Catatan: token Google yang tidak dipakai lama (sekitar 6 bulan) bisa dicabut. Pekerjaan harian (cron)
> memakainya setiap hari sehingga aman. Bila suatu saat unggah Drive gagal dengan pesan "izin ditolak",
> ulangi 2.5 dan ganti `GOOGLE_REFRESH_TOKEN` di Vercel.

---

## 3. Buka proyek di VSCode
1. Ekstrak berkas ZIP, buka foldernya di VSCode (**File → Open Folder**).
2. Buka terminal VSCode (**Terminal → New Terminal**) dan jalankan `npm install` (butuh Node.js 20 atau lebih baru dari nodejs.org).

## 4. Isi `src/lib/config.ts`
Buka berkas itu. Ganti hanya nilai berikut:
- `supabase.url` → Project URL (langkah 1.4)
- `supabase.publishableKey` → Publishable key (langkah 1.4)
- `driveFolderId` → ID folder (langkah 2.1)
- `orgName`, `period` → nama organisasi dan label periode

Nilai-nilai itu aman terlihat publik. **Jangan** menaruh secret/service_role key atau rahasia Google di sini.

## 5. GitHub
Buat repositori kosong di github.com (**New repository**, boleh *Private*, jangan centang README).
Di terminal VSCode, di folder proyek:

```bash
git init
git add .
git commit -m "Versi pertama"
git branch -M main
git remote add origin https://github.com/NAMA-ANDA/NAMA-REPO.git
git push -u origin main
```

## 6. Vercel
1. vercel.com → **Add New… → Project** → **Import** repositori tadi.
2. Sebelum klik **Deploy**, buka **Environment Variables** dan tambahkan lima variabel (Name → Value):

| Name | Value |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | Secret/service_role key (1.4) |
| `GOOGLE_CLIENT_ID` | Client ID (2.4) |
| `GOOGLE_CLIENT_SECRET` | Client secret (2.4) |
| `GOOGLE_REFRESH_TOKEN` | Refresh token (2.5) |
| `CRON_SECRET` | kata acak panjang (≥ 32 huruf/angka), buat sendiri |

3. Klik **Deploy**. Tunggu hingga selesai. ✅ Anda mendapat alamat `https://nama-proyek.vercel.app`.
4. Mengubah variabel di kemudian hari: **Settings → Environment Variables**, lalu **Deployments → ⋯ → Redeploy**.

## 7. Uji pertama
1. Buka alamat Vercel → masuk dengan email dan sandi Admin dari 1.3.
2. Menu **Bidang** → **Tambah Bidang** (mis. Media, Sosial).
3. Menu **Anggota & Struktur** → **Tambah Anggota**. Sandi awal muncul **sekali**; catat dan berikan ke anggotanya.
4. Uji unggah: tambah materi dengan file kecil (<1 MB) lalu file besar (>1 MB), dan buka keduanya. ✅
5. Uji cron: Vercel → proyek → **Settings → Cron Jobs** → tombol **Run** pada `/api/cron/daily`
   (atau dari komputer: `curl -H "Authorization: Bearer ISI_CRON_SECRET" "https://ALAMAT/api/cron/daily?backup=1"`).
   ✅ Jawabannya menunjukkan `database: ok`, `drive: ok`, `backup: ok`, dan folder **Backup** muncul di Drive.

---

## 8. Pemakaian sehari-hari
- **Mengubah tampilan/fitur**: ubah kode di VSCode → `git add . && git commit -m "pesan" && git push` → Vercel memasang otomatis (±1 menit).
- **Mengubah data** (pengumuman, piket, visi-misi, bidang, anggota, peran): langsung dari website, tanpa deploy.
- **Lupa sandi**: tidak ada "lupa sandi" mandiri. Admin memakai **Anggota & Struktur → Akun & Peran → Atur Sandi**.
  Bila **Admin sendiri** lupa: Supabase → **Authentication → Users** → ⋯ pada akunnya → **Send password recovery** atau atur sandi baru.
- **Mengubah singkatan nomor surat** (mis. DKC → ABC), jalankan di SQL Editor:
  `update public.app_settings set value = 'ABC' where key = 'letter_short_name';`
  (hanya berlaku untuk nomor berikutnya).
- **Mengubah hak akses suatu peran**: ubah di **dua** tempat agar cocok: `src/lib/permissions.ts` (tampilan)
  dan `supabase/03_keamanan_rls.sql` (penjaga database; jalankan perubahan kebijakan itu di SQL Editor).
  Bila hanya salah satu diubah, tombol tampil tetapi database menolak, atau sebaliknya.
- **Pergantian pengurus**: ubah peran dan bidang anggota di **Akun & Peran** kapan saja. Nama pelaku di catatan lama tetap tersimpan.

## 9. Menjaga data aman
- **Cadangan**: tiap Minggu dini hari, seluruh tabel disimpan ke Drive folder **Backup** (`cadangan-TANGGAL.json`),
  disimpan 90 hari. File yang diunggah (Supabase/Drive) tidak ikut dalam JSON; yang Drive sudah ada di Drive Anda,
  yang Supabase ada di Storage.
- Cadangan **tidak memuat kata sandi** (Supabase tidak pernah memberikannya). Bila database harus dipulihkan, akun
  perlu dibuat ulang oleh Admin. Mintalah bantuan Claude untuk skrip pemulihan bila diperlukan.
- **Paket gratis Supabase** menjeda proyek yang sepi seminggu; cron harian mencegahnya. Paket gratis tidak punya cadangan
  otomatis dari Supabase, karena itu ada cadangan mingguan di atas. Untuk jaminan lebih kuat, naikkan ke **Pro** (≈ US$25/bulan):
  Supabase → **Organization → Billing**. Tidak perlu mengubah kode.
- **Vercel Hobby** hanya untuk pemakaian non-komersial dan menjalankan cron sehari sekali (sudah sesuai).
- Unduhan file Drive sangat besar bisa terputus oleh batas waktu 60 detik fungsi Vercel Hobby; bila sering terjadi,
  simpan file besar itu dan bagikan lewat tautan Drive pada kolom tautan.

## 10. Bila ada masalah
| Gejala | Penyebab biasa |
|---|---|
| Halaman masuk menulis "belum tersambung ke Supabase" | `config.ts` belum diisi / belum di-push |
| "Email atau kata sandi salah" padahal benar | Akun belum dibuat di Authentication, atau belum "Auto Confirm" |
| Setelah masuk: "Akun Anda belum terdaftar sebagai anggota" | Lupa menjalankan `04_admin_pertama.sql` (atau akun dihapus) |
| "Anda tidak berhak melakukan perubahan ini" | Peran Anda memang tidak boleh; atau `permissions.ts` dan RLS tidak cocok |
| Membuat akun gagal | `SUPABASE_SERVICE_ROLE_KEY` salah/hilang di Vercel (lalu Redeploy) |
| Unggah file besar gagal "Google Drive belum diatur" | Variabel `GOOGLE_*` atau `driveFolderId` belum benar |
| Unggah Drive gagal "izin ditolak" | Refresh token dicabut/kedaluwarsa → ulangi 2.5; pastikan status *In production* |
| Cron `401` | `CRON_SECRET` di Vercel kosong / berbeda |

## 11. Daftar keputusan yang bisa Anda ubah
Keputusan berikut sudah Anda setujui (data anggota hanya diubah Admin dan pemilik datanya; ekspor keuangan hanya Admin dan Bendahara; piket boleh menampilkan anggota nonaktif; file template boleh menyusul). Sisanya bisa Anda koreksi:
- Pembuatan akun/reset sandi lewat route Vercel (bukan Edge Function Supabase) agar tidak perlu memasang Supabase CLI.
- Batas ukuran per file 100 MB (`maxFileSizeMB` di `config.ts`).
- File yang terunggah tetapi tidak dipakai data apa pun dibersihkan otomatis oleh cron setelah 2 hari.
- Halaman depan/landing dihapus; alamat utama langsung ke aplikasi/login.
