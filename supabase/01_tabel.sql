-- =============================================================
-- 01_tabel.sql  —  Tabel dan fungsi bantu
-- Jalankan PERTAMA di Supabase: SQL Editor > New query > tempel > Run.
-- Aman dijalankan ulang di database yang masih kosong. Jangan dijalankan ulang
-- di database yang sudah berisi data.
-- =============================================================

-- ---------- Pengaturan aplikasi (dibaca fungsi nomor surat) ----------
create table public.app_settings (
  key   text primary key,
  value text not null
);
insert into public.app_settings (key, value) values
  ('letter_short_name', 'DKC');   -- singkatan di nomor surat: 004/DKC/XII/2026

-- ---------- Bidang ----------
create table public.bidang (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(btrim(name)) > 0),
  color      text not null default '#5b4bdb',
  created_at timestamptz not null default now()
);
create unique index bidang_name_unik on public.bidang (lower(name));

-- ---------- Anggota (satu baris per akun login) ----------
create table public.members (
  id            uuid primary key references auth.users (id) on delete cascade,
  name          text not null check (length(btrim(name)) > 0),
  birth_place   text not null default '',
  birth_date    date,
  rank          text not null default '',
  nta           text not null default '',
  member_status text not null default 'Aktif',
  role          text not null default 'anggota'
                check (role in ('admin','ketua','wakil','sekretaris','bendahara','ketua_bidang','anggota')),
  bidang_id     uuid references public.bidang (id) on delete restrict,
  email         text not null,
  photo         text,
  created_at    timestamptz not null default now(),
  -- Ketua Bidang dan Anggota wajib punya bidang; peran lain tidak punya bidang.
  constraint members_aturan_bidang check (
    (role in ('ketua_bidang','anggota') and bidang_id is not null)
    or (role not in ('ketua_bidang','anggota') and bidang_id is null)
  )
);
-- Satu bidang hanya boleh punya satu Ketua Bidang.
create unique index satu_ketua_per_bidang on public.members (bidang_id) where role = 'ketua_bidang';
create index members_bidang_idx on public.members (bidang_id);

-- ---------- Visi & misi (satu baris) ----------
create table public.org_profile (
  id      int primary key default 1 check (id = 1),
  vision  text not null default '',
  missions text[] not null default '{}'
);
insert into public.org_profile (id) values (1);

-- ---------- Pengumuman & jadwal piket ----------
create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  body       text not null default '',
  date       date not null default current_date,
  created_at timestamptz not null default now()
);

create table public.piket (
  member_id uuid not null references public.members (id) on delete cascade,
  day       smallint not null check (day between 0 and 6), -- 0 = Senin ... 6 = Minggu
  primary key (member_id, day)
);

-- ---------- Program kerja (bidang_id kosong = program organisasi) ----------
create table public.programs (
  id               uuid primary key default gen_random_uuid(),
  bidang_id        uuid references public.bidang (id) on delete restrict,
  type             text not null check (type in ('tahunan','biasa')),
  tahun            int  not null check (tahun between 2000 and 2100),
  status           text not null default 'belum' check (status in ('belum','proses','terlaksana')),
  name             text not null check (length(btrim(name)) > 0),
  description      text not null default '',
  penanggung_jawab text not null default '',
  total_anggaran   bigint not null default 0 check (total_anggaran >= 0),
  links            text[] not null default '{}',
  report           jsonb,   -- {"text": "...", "files": [...], "updatedAt": "..."}
  created_at       timestamptz not null default now()
);
create index programs_bidang_idx on public.programs (bidang_id);

-- ---------- Agenda (bidang_id kosong = agenda organisasi) ----------
create table public.agendas (
  id             uuid primary key default gen_random_uuid(),
  bidang_id      uuid references public.bidang (id) on delete restrict,
  title          text not null default '',
  date           date,
  start_time     text not null default '',
  end_time       text not null default '',
  place          text not null default '',
  notes          text not null default '',
  status         text not null default 'terjadwal' check (status in ('terjadwal','selesai','batal')),
  files          jsonb not null default '[]',
  delegate_ids   uuid[] not null default '{}',   -- utusan dari daftar anggota (tanpa FK agar riwayat tetap)
  delegate_names text[] not null default '{}',   -- utusan yang diketik bebas
  created_at     timestamptz not null default now(),
  -- minimal satu kolom terisi
  constraint agenda_minimal_satu check (
    title <> '' or date is not null or start_time <> '' or end_time <> '' or place <> ''
    or notes <> '' or jsonb_array_length(files) > 0
    or cardinality(delegate_ids) > 0 or cardinality(delegate_names) > 0
  )
);
create index agendas_bidang_idx on public.agendas (bidang_id);

-- ---------- Dokumen bidang ----------
create table public.doc_categories (
  id        uuid primary key default gen_random_uuid(),
  bidang_id uuid not null references public.bidang (id) on delete cascade,
  name      text not null check (length(btrim(name)) > 0)
);
create unique index doc_categories_unik on public.doc_categories (bidang_id, lower(name));

create table public.bidang_docs (
  id          uuid primary key default gen_random_uuid(),
  bidang_id   uuid not null references public.bidang (id) on delete restrict,
  category_id uuid not null references public.doc_categories (id) on delete restrict,
  title       text not null check (length(btrim(title)) > 0),
  description text not null default '',
  date        date not null default current_date,
  files       jsonb not null default '[]',
  link        text not null default '',
  created_at  timestamptz not null default now(),
  constraint bidang_docs_butuh_isi check (jsonb_array_length(files) > 0 or link <> '')
);
create index bidang_docs_bidang_idx on public.bidang_docs (bidang_id);

-- ---------- Keuangan ----------
create table public.transactions (
  id          uuid primary key default gen_random_uuid(),
  date        date not null,
  type        text not null check (type in ('masuk','keluar')),
  amount      bigint not null check (amount > 0),
  category    text not null default '',
  description text not null default '',
  receipts    jsonb not null default '[]',
  created_at  timestamptz not null default now()
);
create index transactions_date_idx on public.transactions (date);

-- ---------- Materi ----------
create table public.materials (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(btrim(title)) > 0),
  description text not null default '',
  files       jsonb not null default '[]',
  link        text not null default '',
  created_at  timestamptz not null default now(),
  constraint materials_butuh_isi check (jsonb_array_length(files) > 0 or link <> '')
);

-- ---------- Surat & template ----------
create table public.templates (
  id          uuid primary key default gen_random_uuid(),
  category    text not null check (category in ('Surat','Proposal','LPJ','Nota Dinas')),
  name        text not null check (length(btrim(name)) > 0),
  description text not null default '',
  file        jsonb,
  created_at  timestamptz not null default now()
);

create table public.archives (            -- arsip proposal dan LPJ (nomor diketik manual)
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('proposal','lpj')),
  number     text not null default '',
  date       date not null,
  subject    text not null default '',
  file       jsonb,
  created_at timestamptz not null default now()
);

create table public.letters (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null check (kind in ('masuk','keluar','nota')),
  number        text not null check (length(btrim(number)) > 0),
  date          date not null,
  received_date date,
  party         text not null default '',
  subject       text not null default '',
  file          jsonb,
  created_at    timestamptz not null default now(),
  unique (kind, number)
);
create index letters_date_idx on public.letters (date);

-- Penghitung nomor surat per jenis dan per tahun. Hanya naik, tidak pernah turun
-- (nomor yang sudah dihapus tidak dipakai ulang).
create table public.letter_counters (
  kind        text not null check (kind in ('keluar','nota')),
  year        int  not null,
  last_number int  not null default 0,
  primary key (kind, year)
);

-- ---------- Riwayat perubahan ----------
create table public.change_logs (
  id     uuid primary key default gen_random_uuid(),
  at     timestamptz not null default now(),
  actor  text not null,          -- nama pelaku disimpan sebagai teks
  area   text not null,
  action text not null,
  detail text not null default ''
);
create index change_logs_at_idx on public.change_logs (at desc);

-- ---------- Daftar file (Supabase Storage atau Google Drive) ----------
create table public.files (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  size        bigint not null default 0,
  provider    text not null check (provider in ('supabase','drive')),
  ref         text not null,     -- path di Storage, atau ID file di Google Drive
  area        text not null default 'umum' check (area in ('umum','surat')),
  uploaded_by uuid,
  created_at  timestamptz not null default now()
);

-- =============================================================
-- Fungsi bantu hak akses (dipakai oleh kebijakan RLS)
-- =============================================================
create function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.members where id = auth.uid()
$$;

create function public.my_bidang() returns uuid
language sql stable security definer set search_path = public as $$
  select bidang_id from public.members where id = auth.uid()
$$;

create function public.role_in(roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = any (roles), false)
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

-- Orang yang punya akun TETAPI belum terdaftar sebagai anggota tidak boleh melihat data apa pun.
create function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where id = auth.uid())
$$;

-- Admin, Ketua, Wakil Ketua, Sekretaris
create function public.is_surat_group() returns boolean
language sql stable security definer set search_path = public as $$
  select public.role_in(array['admin','ketua','wakil','sekretaris'])
$$;

-- Admin atau Ketua Bidang dari bidang tersebut
create function public.can_manage_bidang(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select b is not null and (
    public.is_admin()
    or (public.my_role() = 'ketua_bidang' and public.my_bidang() = b)
  )
$$;

-- Program: organisasi (b kosong) = Admin, Ketua, Wakil. Bidang = Admin + Ketua Bidangnya.
create function public.can_manage_program(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case when b is null then public.role_in(array['admin','ketua','wakil'])
              else public.can_manage_bidang(b) end
$$;

-- Agenda: organisasi (b kosong) = Admin, Ketua, Wakil, Sekretaris. Bidang = Admin + Ketua Bidangnya.
create function public.can_manage_agenda(b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case when b is null then public.is_surat_group()
              else public.can_manage_bidang(b) end
$$;

-- Tanggal lahir dan email anggota lain tidak terlihat oleh peran Anggota.
create function public.can_see_private() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() is not null and public.my_role() <> 'anggota', false)
$$;

-- Daftar anggota yang dipakai aplikasi. Kolom pribadi hanya muncul untuk yang berhak.
create view public.member_directory as
select
  m.id, m.name, m.rank, m.nta, m.member_status, m.role, m.bidang_id, m.photo, m.created_at,
  case when public.can_see_private() or m.id = auth.uid() then m.birth_place else '' end as birth_place,
  case when public.can_see_private() or m.id = auth.uid() then m.birth_date end as birth_date,
  case when public.can_see_private() or m.id = auth.uid() then m.email else '' end as email
from public.members m
where public.is_member();
