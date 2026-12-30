-- =============================================================
-- 03_keamanan_rls.sql  —  Hak akses di tingkat database (RLS)
-- Jalankan KETIGA, setelah 02_fungsi_trigger.sql.
-- Semua tabel dikunci. Aturan di sini adalah penjaga terakhir: walaupun tampilan
-- aplikasi diakali, database tetap menolak perubahan yang tidak berhak.
-- =============================================================

-- Matikan akses publik (tanpa login) ke semua tabel, lalu beri izin dasar ke pengguna login.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant select, insert, update, delete on
  public.bidang, public.members, public.org_profile, public.announcements, public.piket,
  public.programs, public.agendas, public.doc_categories, public.bidang_docs,
  public.transactions, public.materials, public.templates, public.archives, public.letters,
  public.files
to authenticated;
grant select on public.change_logs, public.member_directory, public.app_settings to authenticated;

-- Fungsi yang boleh dipanggil dari aplikasi (pengguna login)
grant execute on function
  public.is_member(), public.my_role(), public.my_bidang(), public.role_in(text[]), public.is_admin(),
  public.is_surat_group(), public.can_manage_bidang(uuid), public.can_manage_program(uuid),
  public.can_manage_agenda(uuid), public.can_see_private(),
  public.preview_letter_number(text, date),
  public.add_letter(text, date, date, text, text, jsonb, text),
  public.set_piket(jsonb)
to authenticated;
grant execute on all functions in schema public to service_role;

-- ---------- Aktifkan RLS ----------
alter table public.app_settings   enable row level security;
alter table public.bidang         enable row level security;
alter table public.members        enable row level security;
alter table public.org_profile    enable row level security;
alter table public.announcements  enable row level security;
alter table public.piket          enable row level security;
alter table public.programs       enable row level security;
alter table public.agendas        enable row level security;
alter table public.doc_categories enable row level security;
alter table public.bidang_docs    enable row level security;
alter table public.transactions   enable row level security;
alter table public.materials      enable row level security;
alter table public.templates      enable row level security;
alter table public.archives       enable row level security;
alter table public.letters        enable row level security;
alter table public.letter_counters enable row level security;
alter table public.change_logs    enable row level security;
alter table public.files          enable row level security;

-- ---------- app_settings & letter_counters ----------
create policy "baca pengaturan" on public.app_settings for select to authenticated using (public.is_member());
-- letter_counters: tanpa kebijakan = hanya fungsi database (add_letter) yang boleh menyentuhnya.

-- ---------- Bidang: semua boleh lihat, hanya Admin yang mengubah ----------
create policy "bidang lihat"  on public.bidang for select to authenticated using (public.is_member());
create policy "bidang tambah" on public.bidang for insert to authenticated with check (public.is_admin());
create policy "bidang ubah"   on public.bidang for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "bidang hapus"  on public.bidang for delete to authenticated using (public.is_admin());

-- ---------- Anggota ----------
-- Tabel members langsung hanya terbaca oleh diri sendiri dan pengurus; aplikasi memakai view member_directory.
-- Tambah/hapus anggota hanya lewat server (kunci service), tidak ada kebijakan insert/delete.
create policy "anggota lihat" on public.members for select to authenticated
  using (id = auth.uid() or public.can_see_private());
create policy "anggota ubah" on public.members for update to authenticated
  using (public.is_admin() or id = auth.uid())
  with check (public.is_admin() or id = auth.uid());

-- ---------- Dashboard ----------
create policy "profil lihat" on public.org_profile for select to authenticated using (public.is_member());
create policy "profil ubah"  on public.org_profile for update to authenticated
  using (public.is_surat_group()) with check (public.is_surat_group());

create policy "pengumuman lihat"  on public.announcements for select to authenticated using (public.is_member());
create policy "pengumuman tambah" on public.announcements for insert to authenticated with check (public.is_surat_group());
create policy "pengumuman ubah"   on public.announcements for update to authenticated using (public.is_surat_group()) with check (public.is_surat_group());
create policy "pengumuman hapus"  on public.announcements for delete to authenticated using (public.is_surat_group());

-- Piket diubah lewat fungsi set_piket; langsung hanya boleh dibaca.
create policy "piket lihat" on public.piket for select to authenticated using (public.is_member());

-- ---------- Program kerja ----------
create policy "program lihat"  on public.programs for select to authenticated using (public.is_member());
create policy "program tambah" on public.programs for insert to authenticated with check (public.can_manage_program(bidang_id));
create policy "program ubah"   on public.programs for update to authenticated
  using (public.can_manage_program(bidang_id)) with check (public.can_manage_program(bidang_id));
create policy "program hapus"  on public.programs for delete to authenticated using (public.can_manage_program(bidang_id));

-- ---------- Agenda ----------
create policy "agenda lihat"  on public.agendas for select to authenticated using (public.is_member());
create policy "agenda tambah" on public.agendas for insert to authenticated with check (public.can_manage_agenda(bidang_id));
create policy "agenda ubah"   on public.agendas for update to authenticated
  using (public.can_manage_agenda(bidang_id)) with check (public.can_manage_agenda(bidang_id));
create policy "agenda hapus"  on public.agendas for delete to authenticated using (public.can_manage_agenda(bidang_id));

-- ---------- Dokumen bidang ----------
create policy "kategori lihat"  on public.doc_categories for select to authenticated using (public.is_member());
create policy "kategori tambah" on public.doc_categories for insert to authenticated with check (public.can_manage_bidang(bidang_id));
create policy "kategori ubah"   on public.doc_categories for update to authenticated
  using (public.can_manage_bidang(bidang_id)) with check (public.can_manage_bidang(bidang_id));
create policy "kategori hapus"  on public.doc_categories for delete to authenticated using (public.can_manage_bidang(bidang_id));

create policy "dokumen lihat"  on public.bidang_docs for select to authenticated using (public.is_member());
create policy "dokumen tambah" on public.bidang_docs for insert to authenticated with check (public.can_manage_bidang(bidang_id));
create policy "dokumen ubah"   on public.bidang_docs for update to authenticated
  using (public.can_manage_bidang(bidang_id)) with check (public.can_manage_bidang(bidang_id));
create policy "dokumen hapus"  on public.bidang_docs for delete to authenticated using (public.can_manage_bidang(bidang_id));

-- ---------- Keuangan: semua melihat, Admin dan Bendahara mengubah ----------
create policy "transaksi lihat"  on public.transactions for select to authenticated using (public.is_member());
create policy "transaksi tambah" on public.transactions for insert to authenticated with check (public.role_in(array['admin','bendahara']));
create policy "transaksi ubah"   on public.transactions for update to authenticated
  using (public.role_in(array['admin','bendahara'])) with check (public.role_in(array['admin','bendahara']));
create policy "transaksi hapus"  on public.transactions for delete to authenticated using (public.role_in(array['admin','bendahara']));

-- ---------- Materi: semua melihat, Admin/Ketua/Wakil/Sekretaris mengubah ----------
create policy "materi lihat"  on public.materials for select to authenticated using (public.is_member());
create policy "materi tambah" on public.materials for insert to authenticated with check (public.is_surat_group());
create policy "materi ubah"   on public.materials for update to authenticated using (public.is_surat_group()) with check (public.is_surat_group());
create policy "materi hapus"  on public.materials for delete to authenticated using (public.is_surat_group());

-- ---------- Surat & template: hanya Admin/Ketua/Wakil/Sekretaris ----------
create policy "template semua" on public.templates for all to authenticated
  using (public.is_surat_group()) with check (public.is_surat_group());
create policy "arsip semua" on public.archives for all to authenticated
  using (public.is_surat_group()) with check (public.is_surat_group());

create policy "surat lihat" on public.letters for select to authenticated using (public.is_surat_group());
-- Surat keluar dan nota dinas hanya lewat fungsi add_letter (nomor otomatis). Langsung hanya surat masuk.
create policy "surat masuk tambah" on public.letters for insert to authenticated
  with check (public.is_surat_group() and kind = 'masuk');
create policy "surat ubah"  on public.letters for update to authenticated using (public.is_surat_group()) with check (public.is_surat_group());
create policy "surat hapus" on public.letters for delete to authenticated using (public.is_surat_group());

-- ---------- Riwayat: hanya Admin yang melihat; yang menulis adalah trigger ----------
create policy "riwayat lihat" on public.change_logs for select to authenticated using (public.is_admin());

-- ---------- Daftar file ----------
-- Area "surat" hanya terlihat oleh Admin/Ketua/Wakil/Sekretaris; area "umum" oleh semua yang login.
create policy "file lihat" on public.files for select to authenticated
  using (public.is_member() and (area = 'umum' or public.is_surat_group()));
create policy "file tambah" on public.files for insert to authenticated
  with check (uploaded_by = auth.uid() and (area = 'umum' or public.is_surat_group()));
-- Penghapusan file yatim dilakukan server (cron), jadi tidak ada kebijakan hapus.

-- ---------- Penyimpanan file kecil (Supabase Storage) ----------
insert into storage.buckets (id, name, public) values ('berkas', 'berkas', false)
  on conflict (id) do nothing;
-- Pengguna login boleh mengunggah ke bucket ini. Membaca hanya lewat server (route /api/files/...)
-- yang memeriksa hak akses lebih dulu, jadi tidak ada kebijakan select.
create policy "unggah berkas" on storage.objects for insert to authenticated
  with check (bucket_id = 'berkas' and public.is_member());
