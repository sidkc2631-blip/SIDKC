-- =============================================================
-- 02_fungsi_trigger.sql  —  Riwayat perubahan, penjaga aturan, nomor surat atomik
-- Jalankan KEDUA, setelah 01_tabel.sql.
-- =============================================================

-- ---------- Riwayat perubahan ----------
create function public.actor_name() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select name from public.members where id = auth.uid()), 'Sistem')
$$;

create function public.catat(p_area text, p_action text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into public.change_logs (actor, area, action, detail)
  values (public.actor_name(), p_area, p_action, p_detail)
$$;

-- Dipakai server (route Vercel) untuk mencatat pembuatan/penghapusan akun atas nama Admin.
create function public.catat_oleh(p_actor text, p_area text, p_action text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into public.change_logs (actor, area, action, detail)
  values (coalesce(nullif(btrim(p_actor), ''), 'Sistem'), p_area, p_action, p_detail)
$$;

create function public.rupiah(n bigint) returns text
language sql immutable as $$
  select 'Rp' || replace(to_char(n, 'FM999,999,999,999,999'), ',', '.')
$$;

create function public.romawi(m int) returns text
language sql immutable as $$
  select (array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'])[m]
$$;

-- ---------- Keuangan ----------
create function public.trg_transactions_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.transactions;
begin
  if tg_op = 'DELETE' then t := old; else t := new; end if;
  perform public.catat(
    'Keuangan',
    case tg_op when 'INSERT' then 'Menambah transaksi' when 'UPDATE' then 'Mengubah transaksi' else 'Menghapus transaksi' end,
    case t.type when 'masuk' then 'Pemasukan ' else 'Pengeluaran ' end
      || public.rupiah(t.amount) || ' — ' || coalesce(nullif(t.description, ''), t.category)
  );
  return null;
end $$;
create trigger transactions_log after insert or update or delete on public.transactions
  for each row execute function public.trg_transactions_log();

-- ---------- Program kerja: catat perubahan status ----------
create function public.trg_programs_status_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  lbl jsonb := '{"belum":"Belum Terlaksana","proses":"Proses","terlaksana":"Terlaksana"}';
begin
  if new.status is distinct from old.status then
    perform public.catat('Program Kerja', 'Mengubah status program',
      new.name || ': ' || (lbl ->> old.status) || ' → ' || (lbl ->> new.status));
  end if;
  return null;
end $$;
create trigger programs_status_log after update on public.programs
  for each row execute function public.trg_programs_status_log();

-- ---------- Bidang ----------
create function public.trg_bidang_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.catat('Bidang', 'Menambah bidang', 'Bidang "' || new.name || '"');
  elsif tg_op = 'UPDATE' then
    perform public.catat('Bidang', 'Mengubah bidang', 'Bidang "' || new.name || '"');
  else
    perform public.catat('Bidang', 'Menghapus bidang', 'Bidang "' || old.name || '"');
  end if;
  return null;
end $$;
create trigger bidang_log after insert or update or delete on public.bidang
  for each row execute function public.trg_bidang_log();

-- Bidang yang masih dipakai tidak boleh dihapus (pesan jelas untuk pengguna).
create function public.trg_bidang_guard_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.members where bidang_id = old.id) then
    raise exception 'Bidang masih memiliki anggota. Pindahkan anggotanya dulu.';
  end if;
  if exists (select 1 from public.programs where bidang_id = old.id) then
    raise exception 'Bidang masih memiliki program kerja. Hapus programnya dulu.';
  end if;
  if exists (select 1 from public.agendas where bidang_id = old.id) then
    raise exception 'Bidang masih memiliki agenda. Hapus agendanya dulu.';
  end if;
  if exists (select 1 from public.bidang_docs where bidang_id = old.id) then
    raise exception 'Bidang masih memiliki dokumen. Hapus dokumennya dulu.';
  end if;
  return old;
end $$;
create trigger bidang_guard_delete before delete on public.bidang
  for each row execute function public.trg_bidang_guard_delete();

-- Kategori dokumen yang masih dipakai tidak boleh dihapus.
create function public.trg_doc_category_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.bidang_docs where category_id = old.id) then
    -- Bila kategori ikut terhapus karena bidangnya dihapus, bidang_docs sudah kosong (dijaga di atas).
    raise exception 'Kategori masih dipakai dokumen. Pindahkan atau hapus dokumennya dulu.';
  end if;
  return old;
end $$;
create trigger doc_category_guard before delete on public.doc_categories
  for each row execute function public.trg_doc_category_guard();

-- Kategori harus milik bidang yang sama dengan dokumennya.
create function public.trg_bidang_docs_check() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from public.doc_categories where id = new.category_id and bidang_id = new.bidang_id) then
    raise exception 'Kategori tidak sesuai dengan bidang dokumen.';
  end if;
  return new;
end $$;
create trigger bidang_docs_check before insert or update on public.bidang_docs
  for each row execute function public.trg_bidang_docs_check();

-- ---------- Anggota: penjaga kolom yang boleh diubah ----------
create function public.trg_members_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text;
begin
  -- Perubahan dari server (kunci service) atau SQL Editor tidak dibatasi.
  if auth.uid() is null then return new; end if;
  r := public.my_role();

  if new.id <> old.id then raise exception 'ID anggota tidak boleh diubah.'; end if;

  if r = 'admin' then
    if old.id = auth.uid() and new.role <> old.role then
      raise exception 'Admin tidak dapat mengubah perannya sendiri.';
    end if;
    return new;
  end if;

  if new.role <> old.role or new.bidang_id is distinct from old.bidang_id or new.email <> old.email then
    raise exception 'Hanya Admin yang dapat mengubah peran, bidang, dan email.';
  end if;

  -- Selain Admin, siapa pun (termasuk Ketua, Wakil, Sekretaris) hanya boleh mengubah data dirinya sendiri (foto dan tempat/tanggal lahir).
  if old.id <> auth.uid() then raise exception 'Anda tidak berhak mengubah data anggota lain.'; end if;
  if new.name <> old.name or new.rank <> old.rank or new.nta <> old.nta or new.member_status <> old.member_status then
    raise exception 'Anda hanya dapat mengubah foto serta tempat dan tanggal lahir.';
  end if;
  return new;
end $$;
create trigger members_guard before update on public.members
  for each row execute function public.trg_members_guard();

create function public.trg_members_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl jsonb := '{"admin":"Admin","ketua":"Ketua","wakil":"Wakil Ketua","sekretaris":"Sekretaris","bendahara":"Bendahara","ketua_bidang":"Ketua Bidang","anggota":"Anggota"}';
begin
  if new.role <> old.role or new.bidang_id is distinct from old.bidang_id then
    perform public.catat('Akun', 'Mengubah peran / bidang',
      new.name || ': ' || (lbl ->> new.role)
      || coalesce(' · ' || (select name from public.bidang where id = new.bidang_id), ''));
  end if;
  return null;
end $$;
create trigger members_log after update on public.members
  for each row execute function public.trg_members_log();

-- ---------- Surat ----------
create function public.trg_letters_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.number <> old.number or new.kind <> old.kind then
    raise exception 'Nomor dan jenis surat tidak dapat diubah.';
  end if;
  return new;
end $$;
create trigger letters_guard before update on public.letters
  for each row execute function public.trg_letters_guard();

create function public.trg_letters_delete_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.catat('Surat', 'Menghapus surat',
    'Nomor ' || old.number || ' (tidak dipakai ulang) — ' || old.subject);
  return null;
end $$;
create trigger letters_delete_log after delete on public.letters
  for each row execute function public.trg_letters_delete_log();

-- Membangun nomor: keluar "004/DKC/XII/2026", nota dinas "ND/004/DKC/XII/2026".
create function public.bentuk_nomor(p_kind text, p_date date, p_seq int) returns text
language sql stable security definer set search_path = public as $$
  select case when p_kind = 'nota' then 'ND/' else '' end
    || lpad(p_seq::text, 3, '0') || '/'
    || coalesce((select value from public.app_settings where key = 'letter_short_name'), 'ORG') || '/'
    || public.romawi(extract(month from p_date)::int) || '/'
    || extract(year from p_date)::int::text
$$;

-- Pratinjau nomor berikutnya (tidak menaikkan penghitung).
create function public.preview_letter_number(p_kind text, p_date date) returns text
language plpgsql stable security definer set search_path = public as $$
declare seq int;
begin
  if not public.is_surat_group() then raise exception 'Tidak berhak.'; end if;
  if p_kind not in ('keluar','nota') then raise exception 'Jenis surat tidak valid.'; end if;
  select coalesce(last_number, 0) + 1 into seq from public.letter_counters
    where kind = p_kind and year = extract(year from p_date)::int;
  return public.bentuk_nomor(p_kind, p_date, coalesce(seq, 1));
end $$;

-- Menambah surat. Nomor surat keluar dan nota dinas dibuat otomatis dan atomik
-- (dua orang yang menyimpan bersamaan tidak akan mendapat nomor yang sama).
create function public.add_letter(
  p_kind text, p_date date, p_received_date date, p_party text, p_subject text,
  p_file jsonb, p_number text default ''
) returns public.letters
language plpgsql security definer set search_path = public as $$
declare
  seq int; num text; yr int; res public.letters;
begin
  if not public.is_surat_group() then raise exception 'Anda tidak berhak mengelola surat.'; end if;
  if p_kind not in ('masuk','keluar','nota') then raise exception 'Jenis surat tidak valid.'; end if;
  if p_date is null then raise exception 'Tanggal surat wajib diisi.'; end if;

  if p_kind = 'masuk' then
    num := btrim(coalesce(p_number, ''));
    if num = '' then raise exception 'Nomor surat masuk wajib diisi.'; end if;
  else
    yr := extract(year from p_date)::int;
    insert into public.letter_counters (kind, year, last_number) values (p_kind, yr, 1)
      on conflict (kind, year) do update set last_number = public.letter_counters.last_number + 1
      returning last_number into seq;
    num := public.bentuk_nomor(p_kind, p_date, seq);
  end if;

  insert into public.letters (kind, number, date, received_date, party, subject, file)
  values (p_kind, num, p_date, case when p_kind = 'masuk' then p_received_date end,
          btrim(coalesce(p_party, '')), btrim(coalesce(p_subject, '')), p_file)
  returning * into res;
  return res;
end $$;

-- ---------- Jadwal piket (ganti seluruh jadwal sekaligus) ----------
create function public.set_piket(p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare k text; mid text;
begin
  if not public.is_surat_group() then raise exception 'Anda tidak berhak mengubah jadwal piket.'; end if;
  delete from public.piket where true;
  for k in select jsonb_object_keys(p_data) loop
    if k !~ '^[0-6]$' then continue; end if;
    for mid in select jsonb_array_elements_text(p_data -> k) loop
      insert into public.piket (member_id, day) values (mid::uuid, k::smallint)
      on conflict do nothing;
    end loop;
  end loop;
end $$;

-- ---------- Admin pertama ----------
-- Dijalankan sekali dari SQL Editor (lihat 04_admin_pertama.sql).
create function public.bootstrap_admin(p_email text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if exists (select 1 from public.members where role = 'admin') then
    raise exception 'Admin sudah ada. Fungsi ini hanya untuk membuat Admin pertama.';
  end if;
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then
    raise exception 'Akun % belum ada di Authentication > Users. Buat dulu akunnya di sana.', p_email;
  end if;
  insert into public.members (id, name, email, role, member_status, rank)
  values (uid, btrim(p_name), lower(btrim(p_email)), 'admin', 'Aktif', 'Pengurus Inti');
  perform public.catat_oleh(p_name, 'Akun', 'Membuat akun', 'Admin pertama ' || p_name);
  return 'Berhasil: ' || p_name || ' sekarang menjadi Admin.';
end $$;
