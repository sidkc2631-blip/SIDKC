-- =============================================================
-- 04_admin_pertama.sql  —  Menjadikan satu akun sebagai Admin pertama
-- Jalankan KEEMPAT, setelah Anda membuat satu akun di:
--   Supabase > Authentication > Users > Add user > Create new user
--   (isi email dan kata sandi, centang "Auto Confirm User").
-- Ganti email dan nama di bawah, lalu Run.
-- =============================================================
select public.bootstrap_admin('GANTI-DENGAN-EMAIL-ANDA@contoh.com', 'GANTI DENGAN NAMA LENGKAP ANDA');
