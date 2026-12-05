-- ============================================================================
-- UKK RISPI UIN AR-RANIRY — GABUNGAN SELURUH SKRIP SQL (SIAP SALIN KE SQL EDITOR)
-- Catatan: Dibuat agar seluruh skema, migrasi, kebijakan RLS, dan seed dapat
-- dijalankan dalam satu berkas. Periksa ulang urutan migrasi bila database sudah
-- memiliki tabel lama agar tidak ada konflik kebijakan/constraint.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/00_full_schema.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- UKK RISPI — SKEMA LENGKAP (versi bersih, untuk project Supabase baru)
-- Jalankan file ini SEKALI, dari atas sampai bawah, di SQL Editor.
-- Aman dijalankan ulang kalau perlu (idempotent).
-- ================================================================

create extension if not exists "pgcrypto";

-- ================================================================
-- 1. TABEL ADMINS + ROLE
-- ================================================================
create table if not exists admins (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text,
  role text not null default 'admin' check (role in ('super_admin', 'admin')),
  is_active boolean not null default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ================================================================
-- 2. FUNGSI HELPER (dibuat lebih awal karena dipakai banyak policy)
-- ================================================================
create or replace function is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from admins where id = auth.uid() and is_active = true
  );
$$;

create or replace function is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from admins where id = auth.uid() and role = 'super_admin' and is_active = true
  );
$$;

-- Proteksi: tidak bisa ubah/hapus akun sendiri, tidak bisa menyisakan
-- nol Super Admin aktif.
create or replace function admins_protect_self_and_last_super()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  active_super_count int;
begin
  if tg_op = 'DELETE' then
    if old.id = auth.uid() then
      raise exception 'Tidak bisa menghapus akun sendiri.';
    end if;
    if old.role = 'super_admin' and old.is_active then
      select count(*) into active_super_count from admins
        where role = 'super_admin' and is_active = true and id <> old.id;
      if active_super_count = 0 then
        raise exception 'Minimal harus ada satu Super Admin aktif.';
      end if;
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.id = auth.uid()
       and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
      raise exception 'Tidak bisa mengubah role atau status akun sendiri.';
    end if;
    if old.role = 'super_admin' and old.is_active
       and (new.role <> 'super_admin' or new.is_active = false) then
      select count(*) into active_super_count from admins
        where role = 'super_admin' and is_active = true and id <> old.id;
      if active_super_count = 0 then
        raise exception 'Minimal harus ada satu Super Admin aktif.';
      end if;
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_admins_protect on admins;
create trigger trg_admins_protect
  before update or delete on admins
  for each row execute function admins_protect_self_and_last_super();

-- Undang admin baru lewat email (orang itu harus sudah punya akun Auth).
create or replace function add_admin_by_email(p_email text, p_role text)
returns admins
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
  result admins;
begin
  if not is_super_admin() then
    raise exception 'Hanya Super Admin yang boleh menambah admin.';
  end if;
  if p_role not in ('super_admin', 'admin') then
    raise exception 'Role tidak valid.';
  end if;

  select id into target_id from auth.users where email = p_email;
  if target_id is null then
    raise exception 'Belum ada akun dengan email ini. Buat dulu lewat Authentication > Add User di Supabase, baru undang lagi di sini.';
  end if;

  insert into admins (id, email, name, role, is_active)
  values (target_id, p_email, split_part(p_email, '@', 1), p_role, true)
  on conflict (id) do update
    set role = excluded.role, is_active = true, updated_at = now()
  returning * into result;

  return result;
end;
$$;

-- RLS tabel admins
alter table admins enable row level security;

drop policy if exists "admin read admins" on admins;
create policy "admin read admins" on admins for select
  using (is_admin());

drop policy if exists "super_admin manage admins" on admins;
create policy "super_admin manage admins" on admins for all
  using (is_super_admin())
  with check (is_super_admin());

-- ================================================================
-- 3. STRUKTUR ORGANISASI: Pimpinan Inti, Bidang, Anggota Bidang
-- ================================================================
create table if not exists pimpinan_inti (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  photo_url text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

create table if not exists bidang (
  id uuid primary key default gen_random_uuid(),
  index_no text,
  title text not null,
  description text,
  ketua text,
  photo_url text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

create table if not exists bidang_anggota (
  id uuid primary key default gen_random_uuid(),
  bidang_id uuid references bidang(id) on delete cascade,
  name text not null,
  sort_order int default 0
);

alter table pimpinan_inti enable row level security;
alter table bidang enable row level security;
alter table bidang_anggota enable row level security;

drop policy if exists "public read pimpinan_inti" on pimpinan_inti;
create policy "public read pimpinan_inti" on pimpinan_inti for select using (true);
drop policy if exists "admin write pimpinan_inti" on pimpinan_inti;
create policy "admin write pimpinan_inti" on pimpinan_inti for all
  using (is_admin()) with check (is_admin());

drop policy if exists "public read bidang" on bidang;
create policy "public read bidang" on bidang for select using (true);
drop policy if exists "admin write bidang" on bidang;
create policy "admin write bidang" on bidang for all
  using (is_admin()) with check (is_admin());

drop policy if exists "public read bidang_anggota" on bidang_anggota;
create policy "public read bidang_anggota" on bidang_anggota for select using (true);
drop policy if exists "admin write bidang_anggota" on bidang_anggota;
create policy "admin write bidang_anggota" on bidang_anggota for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 4. PRESTASI
-- ================================================================
create table if not exists prestasi (
  id uuid primary key default gen_random_uuid(),
  year text,
  rank text,
  rank_class text,
  title text,
  competition text,
  level text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

alter table prestasi enable row level security;
drop policy if exists "public read prestasi" on prestasi;
create policy "public read prestasi" on prestasi for select using (true);
drop policy if exists "admin write prestasi" on prestasi;
create policy "admin write prestasi" on prestasi for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 5. PUBLIKASI (dengan Draft/Publish)
-- ================================================================
create table if not exists publikasi (
  id uuid primary key default gen_random_uuid(),
  title text,
  meta text,
  badge text,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz default now(),
  sort_order int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table publikasi enable row level security;
drop policy if exists "public read publikasi" on publikasi;
create policy "public read publikasi" on publikasi for select
  using (status = 'published' or is_admin());
drop policy if exists "admin write publikasi" on publikasi;
create policy "admin write publikasi" on publikasi for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 6. GALERI
-- ================================================================
create table if not exists galeri (
  id uuid primary key default gen_random_uuid(),
  title text,
  date_label text,
  photo_url text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

alter table galeri enable row level security;
drop policy if exists "public read galeri" on galeri;
create policy "public read galeri" on galeri for select using (true);
drop policy if exists "admin write galeri" on galeri;
create policy "admin write galeri" on galeri for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 7. KONTAK (baris tunggal)
-- ================================================================
create table if not exists kontak (
  id int primary key default 1,
  alamat text,
  kerja_sama text,
  instagram text,
  email text,
  form_url text,
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);
insert into kontak (id, alamat, kerja_sama, instagram, email, form_url)
  values (1, 'Gedung FTK, Kampus UIN Ar-Raniry, Banda Aceh, Indonesia', '+62 8xx-xxxx-xxxx', '@ukkrispi', 'ukkrispi@ar-raniry.ac.id', '')
  on conflict (id) do nothing;

alter table kontak enable row level security;
drop policy if exists "public read kontak" on kontak;
create policy "public read kontak" on kontak for select using (true);
drop policy if exists "admin write kontak" on kontak;
create policy "admin write kontak" on kontak for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 8. VISI & MISI (baris tunggal)
-- ================================================================
create table if not exists visi_misi (
  id int primary key default 1,
  visi text,
  misi text,
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);
insert into visi_misi (id, visi, misi)
  values (1, '', '')
  on conflict (id) do nothing;

alter table visi_misi enable row level security;
drop policy if exists "public read visi_misi" on visi_misi;
create policy "public read visi_misi" on visi_misi for select using (true);
drop policy if exists "admin write visi_misi" on visi_misi;
create policy "admin write visi_misi" on visi_misi for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 9. KALENDER KEGIATAN
-- ================================================================
create table if not exists calendar_events (
  id uuid primary key default gen_random_uuid(),
  event_date date not null unique,
  title text,
  time_label text,
  location text,
  description text,
  updated_at timestamptz default now()
);

alter table calendar_events enable row level security;
drop policy if exists "public read calendar_events" on calendar_events;
create policy "public read calendar_events" on calendar_events for select using (true);
drop policy if exists "admin write calendar_events" on calendar_events;
create policy "admin write calendar_events" on calendar_events for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 10. STATISTIK HERO (baris tunggal)
-- ================================================================
create table if not exists hero_stats (
  id int primary key default 1,
  stat1_value text default '50+',
  stat1_label text default 'Anggota aktif',
  stat2_value text default '12',
  stat2_label text default 'Naskah terpublikasi',
  stat3_value text default '4',
  stat3_label text default 'Divisi riset',
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);
insert into hero_stats (id) values (1) on conflict (id) do nothing;

alter table hero_stats enable row level security;
drop policy if exists "public read hero_stats" on hero_stats;
create policy "public read hero_stats" on hero_stats for select using (true);
drop policy if exists "admin write hero_stats" on hero_stats;
create policy "admin write hero_stats" on hero_stats for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 11. KONTEN BSO / SEULAWAH (baris tunggal)
-- ================================================================
create table if not exists bso_content (
  id int primary key default 1,
  eyebrow_active text default 'Seulawah — Kompetisi & Lomba',
  eyebrow_soon text default 'Segera hadir',
  tagline text default 'Pusat Persiapan Kompetisi & Lomba',
  title text default 'Seulawah',
  description text default 'Menyiapkan anggota RISPI menghadapi kompetisi karya tulis, debat ilmiah, dan olimpiade tingkat nasional — mulai dari pematangan gagasan, simulasi lomba, hingga pendampingan hari-H.',
  tags text[] default array['Karya Tulis Ilmiah','Debat & Business Case','Presentasi Ilmiah','Simulasi Lomba'],
  cta_label text default 'Lihat Program Seulawah',
  medal_caption text default 'Seulawah · Divisi Kompetisi',
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);
insert into bso_content (id) values (1) on conflict (id) do nothing;

alter table bso_content enable row level security;
drop policy if exists "public read bso_content" on bso_content;
create policy "public read bso_content" on bso_content for select using (true);
drop policy if exists "admin write bso_content" on bso_content;
create policy "admin write bso_content" on bso_content for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 12. BERITA / ARTIKEL (dengan Draft/Publish)
-- ================================================================
create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  excerpt text,
  content text,
  thumbnail_url text,
  author_id uuid references admins(id),
  category text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table articles enable row level security;
drop policy if exists "public read articles" on articles;
create policy "public read articles" on articles for select
  using (status = 'published' or is_admin());
drop policy if exists "admin write articles" on articles;
create policy "admin write articles" on articles for all
  using (is_admin()) with check (is_admin());

-- ================================================================
-- 13. ACTIVITY LOG
-- ================================================================
create table if not exists activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references admins(id),
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  description text,
  created_at timestamptz default now()
);

alter table activity_logs enable row level security;
drop policy if exists "admin insert activity_logs" on activity_logs;
create policy "admin insert activity_logs" on activity_logs for insert
  with check (is_admin());
drop policy if exists "admin read activity_logs" on activity_logs;
create policy "admin read activity_logs" on activity_logs for select
  using (is_admin());
-- Sengaja TIDAK ada policy update/delete — log tidak boleh diubah siapa pun.

-- ================================================================
-- 14. STORAGE — bucket "media" + kebijakan aksesnya
-- ================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values (
    'media', 'media', true,
    8388608, -- 8MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  )
  on conflict (id) do update
    set file_size_limit = 8388608,
        allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "public read media" on storage.objects;
create policy "public read media" on storage.objects for select
  using (bucket_id = 'media');

drop policy if exists "admin upload media" on storage.objects;
create policy "admin upload media" on storage.objects for insert
  with check (bucket_id = 'media' and is_admin());

drop policy if exists "admin update media" on storage.objects;
create policy "admin update media" on storage.objects for update
  using (bucket_id = 'media' and is_admin());

drop policy if exists "admin delete media" on storage.objects;
create policy "admin delete media" on storage.objects for delete
  using (bucket_id = 'media' and is_admin());

-- ================================================================
-- 15. ISI DATA STRUKTUR ORGANISASI (data asli RISPI)
-- ================================================================
insert into pimpinan_inti (name, role, sort_order)
select * from (values
  ('Riziq Elfathir', 'Ketua Umum', 0),
  ('Nahzafusy Syima', 'Sekretaris Umum', 1),
  ('Cut Meutia', 'Bendahara Umum', 2)
) as v(name, role, sort_order)
where not exists (select 1 from pimpinan_inti);

insert into bidang (index_no, title, description, ketua, sort_order)
select * from (values
  ('01', 'Penelitian, Pengembangan, dan Publikasi Ilmiah',
   'Mendampingi riset, pengembangan program, dan publikasi karya ilmiah anggota.',
   'Nura Avadatis Sulha Hassan', 0),
  ('02', 'Pengembangan Sumber Daya Manusia',
   'Pembinaan, pelatihan, dan pengembangan kapasitas anggota RISPI.',
   'Muhammad Hani Syafiyyurrahman', 1),
  ('03', 'Hubungan Masyarakat dan Media',
   'Kerja sama eksternal, dokumentasi, dan pengelolaan media RISPI.',
   'Belqis Putri Fauzi', 2)
) as v(index_no, title, description, ketua, sort_order)
where not exists (select 1 from bidang);

insert into bidang_anggota (bidang_id, name, sort_order)
select b.id, v.name, v.sort_order
from (values
  ('Penelitian, Pengembangan, dan Publikasi Ilmiah', 'Abe Yafi Muqaddas', 0),
  ('Penelitian, Pengembangan, dan Publikasi Ilmiah', 'Teuku Ananta Aulia', 1),
  ('Penelitian, Pengembangan, dan Publikasi Ilmiah', 'Nadzli Dhea Syahrani', 2),
  ('Pengembangan Sumber Daya Manusia', 'Dimas Sagara', 0),
  ('Pengembangan Sumber Daya Manusia', 'Nabila Ramadhania', 1),
  ('Pengembangan Sumber Daya Manusia', 'Seri Minta', 2),
  ('Pengembangan Sumber Daya Manusia', 'Naila Nazira', 3),
  ('Hubungan Masyarakat dan Media', 'Nadhifah Azzuhra', 0),
  ('Hubungan Masyarakat dan Media', 'Nailatul Athiah', 1),
  ('Hubungan Masyarakat dan Media', 'Farah Munira', 2),
  ('Hubungan Masyarakat dan Media', 'Radhwa Taqiyya', 3),
  ('Hubungan Masyarakat dan Media', 'Zaitun Ramadhani', 4)
) as v(bidang_title, name, sort_order)
join bidang b on b.title = v.bidang_title
where not exists (select 1 from bidang_anggota);

-- ================================================================
-- SELESAI. Langkah terakhir (manual, tidak bisa lewat SQL):
-- 1. Authentication > Add User → buat akun Super Admin pertamamu
--    (centang "Auto Confirm User").
-- 2. Jalankan query ini (ganti email-nya):
--
--    insert into admins (id, email, name, role, is_active)
--    select id, email, split_part(email,'@',1), 'super_admin', true
--    from auth.users where email = 'email-kamu@contoh.com';
-- ================================================================

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_bso_content.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- Tambahan: konten BSO (Seulawah) jadi editable.
-- Aman dijalankan berkali-kali (idempotent).
-- ================================================================

create table if not exists bso_content (
  id int primary key default 1,
  eyebrow_active text default 'Seulawah — Kompetisi & Lomba',
  eyebrow_soon text default 'Segera hadir',
  tagline text default 'Pusat Persiapan Kompetisi & Lomba',
  title text default 'Seulawah',
  description text default 'Menyiapkan anggota RISPI menghadapi kompetisi karya tulis, debat ilmiah, dan olimpiade tingkat nasional — mulai dari pematangan gagasan, simulasi lomba, hingga pendampingan hari-H.',
  tags text[] default array['Karya Tulis Ilmiah','Debat & Business Case','Presentasi Ilmiah','Simulasi Lomba'],
  cta_label text default 'Lihat Program Seulawah',
  medal_caption text default 'Seulawah · Divisi Kompetisi',
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);

insert into bso_content (id)
  values (1)
  on conflict (id) do nothing;

alter table bso_content enable row level security;

drop policy if exists "public read bso_content" on bso_content;
create policy "public read bso_content" on bso_content for select
  using (true);

drop policy if exists "admin write bso_content" on bso_content;
create policy "admin write bso_content" on bso_content for all
  using (is_admin())
  with check (is_admin());

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_calendar_table.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- Tambahan: tabel Kalender Kegiatan (jalankan sekali di SQL Editor)
-- ================================================================

create table if not exists calendar_events (
  id uuid primary key default gen_random_uuid(),
  event_date date not null unique,
  title text,
  time_label text,
  location text,
  description text,
  updated_at timestamptz default now()
);

alter table calendar_events enable row level security;

create policy "public read calendar_events" on calendar_events for select
  using (true);

create policy "admin write calendar_events" on calendar_events for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_hero_stats.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- Tambahan: statistik di Hero (50+ Anggota aktif, dst) jadi editable.
-- Aman dijalankan berkali-kali (idempotent).
-- ================================================================

create table if not exists hero_stats (
  id int primary key default 1,
  stat1_value text default '50+',
  stat1_label text default 'Anggota aktif',
  stat2_value text default '12',
  stat2_label text default 'Naskah terpublikasi',
  stat3_value text default '4',
  stat3_label text default 'Divisi riset',
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);

insert into hero_stats (id)
  values (1)
  on conflict (id) do nothing;

alter table hero_stats enable row level security;

drop policy if exists "public read hero_stats" on hero_stats;
create policy "public read hero_stats" on hero_stats for select
  using (true);

drop policy if exists "admin write hero_stats" on hero_stats;
create policy "admin write hero_stats" on hero_stats for all
  using (is_admin())
  with check (is_admin());

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_kontak_email.sql
-- ----------------------------------------------------------------------------
-- Tambah kolom email di tabel kontak (aman dijalankan berkali-kali,
-- tidak menghapus data yang sudah ada).
alter table kontak add column if not exists email text;

-- Isi nilai awal kalau masih kosong -- ganti sesuai email resmi
-- organisasi yang sebenarnya.
update kontak set email = 'ukkrispi@ar-raniry.ac.id'
where id = 1 and (email is null or email = '');

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_organization_repository.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- REPOSITORY DOKUMEN ORGANISASI UKK RISPI
-- Mendukung klasifikasi dokumen resmi dengan akses publik vs internal.
-- Jalankan di Supabase SQL Editor (idempotent).
-- ================================================================

create table if not exists organization_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (
    category in (
      'AD/ART',
      'SOP',
      'Pedoman Organisasi',
      'Laporan Pertanggungjawaban',
      'Arsip Kepengurusan',
      'Laporan Kegiatan',
      'Dokumen Resmi',
      'Template Administrasi'
    )
  ),
  period text,
  summary text,
  file_url text not null,
  is_public boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table organization_documents enable row level security;

drop policy if exists "public read public published org docs" on organization_documents;
create policy "public read public published org docs"
  on organization_documents for select
  using (is_public = true and status = 'published');

drop policy if exists "admin read all org docs" on organization_documents;
create policy "admin read all org docs"
  on organization_documents for select
  using (is_admin());

drop policy if exists "admin insert org docs" on organization_documents;
create policy "admin insert org docs"
  on organization_documents for insert
  with check (is_admin());

drop policy if exists "admin update org docs" on organization_documents;
create policy "admin update org docs"
  on organization_documents for update
  using (is_admin())
  with check (is_admin());

drop policy if exists "admin delete org docs" on organization_documents;
create policy "admin delete org docs"
  on organization_documents for delete
  using (is_admin());

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_program_kerja.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- PROGRAM KERJA — menghubungkan tombol "Lihat Program" yang sudah
-- ada di kartu Bidang ke database sungguhan (sebelumnya tombol itu
-- ada tapi tidak mengarah ke mana pun / href="#").
-- Aman dijalankan berkali-kali. Tidak menghapus data existing.
-- Database boleh (memang sengaja) kosong -- TIDAK ada data dummy
-- yang di-insert di sini, isi manual lewat /admin/program setelah
-- rapat kerja resmi.
-- ================================================================

-- ---------- A. Tambah slug ke tabel bidang (untuk URL /program/[slug]) ----------
alter table bidang add column if not exists slug text;

update bidang set slug = 'riset'
  where slug is null and title ilike '%Penelitian%';
update bidang set slug = 'psdm'
  where slug is null and title ilike '%Sumber Daya%';
update bidang set slug = 'humas-media'
  where slug is null and title ilike '%Humas%';
-- fallback generik untuk bidang lain yang mungkin ditambah nanti
update bidang set slug = lower(regexp_replace(regexp_replace(title, '[^a-zA-Z0-9\s]', '', 'g'), '\s+', '-', 'g'))
  where slug is null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bidang_slug_unique') then
    alter table bidang add constraint bidang_slug_unique unique (slug);
  end if;
end $$;

-- ---------- B. Tabel programs ----------
create table if not exists programs (
  id uuid primary key default gen_random_uuid(),
  division_id uuid references bidang(id) on delete cascade,
  title text not null,
  slug text not null,
  description text,
  objective text,
  person_in_charge text,
  start_date date,
  end_date date,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  image_url text,
  sort_order int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (division_id, slug)
);

alter table programs enable row level security;

drop policy if exists "public read programs" on programs;
create policy "public read programs" on programs for select
  using (status = 'published' or is_admin());

drop policy if exists "admin write programs" on programs;
create policy "admin write programs" on programs for all
  using (is_admin())
  with check (is_admin());

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_two_more_admins.sql
-- ----------------------------------------------------------------------------
-- Daftarkan dua akun ini sebagai Admin (bukan Super Admin).
-- Pastikan kedua akun sudah dibuat lebih dulu lewat
-- Authentication > Add User (dengan Auto Confirm User dicentang):
--   1. ukkrispi@ar-raniry.ac.id / UKK123
--   2. belqis2029@gmail.com / 12345678910

insert into admins (id, email, name, role, is_active)
select id, email, split_part(email, '@', 1), 'admin', true
from auth.users
where email = 'ukkrispi@ar-raniry.ac.id'
on conflict (id) do update
  set is_active = true, updated_at = now();

insert into admins (id, email, name, role, is_active)
select id, email, split_part(email, '@', 1), 'admin', true
from auth.users
where email = 'belqis2029@gmail.com'
on conflict (id) do update
  set is_active = true, updated_at = now();

-- Cek hasilnya:
select email, role, is_active from admins
where email in ('ukkrispi@ar-raniry.ac.id', 'belqis2029@gmail.com');

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_two_super_admins.sql
-- ----------------------------------------------------------------------------
-- Jadikan dua akun ini Super Admin.
-- Pastikan kedua akun sudah dibuat lewat Authentication > Add User
-- (dengan Auto Confirm User dicentang) sebelum menjalankan ini.

insert into admins (id, email, name, role, is_active)
select id, email, split_part(email, '@', 1), 'super_admin', true
from auth.users
where email = 'syahranidhea5@gmail.com'
on conflict (id) do update
  set role = 'super_admin', is_active = true, updated_at = now();

insert into admins (id, email, name, role, is_active)
select id, email, split_part(email, '@', 1), 'super_admin', true
from auth.users
where email = 'riziqelfathir@gmail.com'
on conflict (id) do update
  set role = 'super_admin', is_active = true, updated_at = now();

-- Cek hasilnya:
select email, role, is_active from admins
where email in ('syahranidhea5@gmail.com', 'riziqelfathir@gmail.com');

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/fix_rls_recursion.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- FIX: infinite recursion pada RLS policy admin.
-- Jalankan seluruh file ini sekali di Supabase SQL Editor.
-- Tidak menghapus data apa pun, hanya memperbaiki aturan keamanan.
-- ================================================================

-- 1) Fungsi is_admin() yang boleh mengecek tabel admins
--    tanpa kena aturan RLS tabel admins itu sendiri.
create or replace function is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from admins where id = auth.uid());
$$;

-- 2) Ganti semua policy "admin write ..." supaya pakai is_admin()
--    (drop dulu yang lama, baru buat ulang).

drop policy if exists "admin write pimpinan_inti" on pimpinan_inti;
create policy "admin write pimpinan_inti" on pimpinan_inti for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write bidang" on bidang;
create policy "admin write bidang" on bidang for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write bidang_anggota" on bidang_anggota;
create policy "admin write bidang_anggota" on bidang_anggota for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write prestasi" on prestasi;
create policy "admin write prestasi" on prestasi for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write publikasi" on publikasi;
create policy "admin write publikasi" on publikasi for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write galeri" on galeri;
create policy "admin write galeri" on galeri for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write kontak" on kontak;
create policy "admin write kontak" on kontak for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write visi_misi" on visi_misi;
create policy "admin write visi_misi" on visi_misi for all
  using (is_admin()) with check (is_admin());

drop policy if exists "admin write calendar_events" on calendar_events;
create policy "admin write calendar_events" on calendar_events for all
  using (is_admin()) with check (is_admin());

-- 3) Perbaiki policy SELECT pada tabel admins itu sendiri
--    (ini sumber utama recursion-nya).
drop policy if exists "admin read admins" on admins;
create policy "admin read admins" on admins for select
  using (is_admin());

-- 4) Perbaiki policy storage (upload/update/delete foto).
drop policy if exists "admin upload media" on storage.objects;
create policy "admin upload media" on storage.objects for insert
  with check (bucket_id = 'media' and is_admin());

drop policy if exists "admin update media" on storage.objects;
create policy "admin update media" on storage.objects for update
  using (bucket_id = 'media' and is_admin());

drop policy if exists "admin delete media" on storage.objects;
create policy "admin delete media" on storage.objects for delete
  using (bucket_id = 'media' and is_admin());

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/harden_storage_bucket.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- Batasi bucket "media" cuma boleh menerima file gambar, maks 8MB.
-- Ini ditegakkan di server (Supabase), tidak bisa dilewati walau
-- seseorang coba upload langsung lewat API tanpa lewat website.
-- Aman dijalankan berkali-kali.
-- ================================================================

update storage.buckets
set
  file_size_limit = 8388608, -- 8MB dalam bytes
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
where id = 'media';

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/phase2_admin_system.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- FASE 2: Role Admin, Draft/Publish, Activity Log, Berita/Artikel
-- Aman dijalankan BERKALI-KALI di Supabase SQL Editor (idempotent) —
-- hanya menambah kolom/tabel baru, tidak menghapus data lama.
-- ================================================================

-- ---------- A. Role pada tabel admins ----------

-- Tambah kolom role HANYA kalau belum ada, dan HANYA saat itu promosikan
-- semua admin existing jadi super_admin (supaya tidak ada yang kehilangan
-- akses). Kalau script ini dijalankan ulang di kemudian hari, baris ini
-- tidak akan menimpa lagi admin yang sudah sengaja diturunkan rolenya.
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_name = 'admins' and column_name = 'role'
  ) then
    alter table admins add column role text not null default 'admin';
    update admins set role = 'super_admin';
  end if;
end $$;

-- Constraint dibuat hanya kalau belum ada (ALTER TABLE ADD CONSTRAINT
-- tidak punya IF NOT EXISTS bawaan, jadi dibungkus manual).
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'admins_role_check'
  ) then
    alter table admins add constraint admins_role_check
      check (role in ('super_admin', 'admin'));
  end if;
end $$;

-- Untuk menurunkan admin tertentu jadi role biasa, jalankan manual:
--   update admins set role = 'admin' where email = 'contoh@rispi.id';

create or replace function is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from admins where id = auth.uid() and role = 'super_admin'
  );
$$;

drop policy if exists "admin read admins" on admins;
create policy "admin read admins" on admins for select
  using (is_admin());

drop policy if exists "super_admin manage admins" on admins;
create policy "super_admin manage admins" on admins for all
  using (is_super_admin())
  with check (is_super_admin());

-- ---------- B. Draft / Publish untuk Publikasi ----------
alter table publikasi add column if not exists status text not null default 'published';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'publikasi_status_check'
  ) then
    alter table publikasi add constraint publikasi_status_check
      check (status in ('draft', 'published', 'archived'));
  end if;
end $$;

alter table publikasi add column if not exists published_at timestamptz default now();
alter table publikasi add column if not exists created_at timestamptz default now();
alter table publikasi add column if not exists updated_at timestamptz default now();

-- Data lama otomatis 'published' lewat default di atas — tidak ada yang hilang.

drop policy if exists "public read publikasi" on publikasi;
create policy "public read publikasi" on publikasi for select
  using (status = 'published' or is_admin());

-- ---------- C. Tabel Berita / Artikel ----------
create table if not exists articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text unique not null,
  excerpt text,
  content text,
  thumbnail_url text,
  author_id uuid references admins(id),
  category text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table articles enable row level security;

drop policy if exists "public read articles" on articles;
create policy "public read articles" on articles for select
  using (status = 'published' or is_admin());

drop policy if exists "admin write articles" on articles;
create policy "admin write articles" on articles for all
  using (is_admin())
  with check (is_admin());

-- ---------- D. Activity Log ----------
create table if not exists activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references admins(id),
  actor_email text,
  action text not null,        -- create | update | delete | publish | unpublish | archive | login | upload | crop | role_change
  entity_type text not null,   -- publikasi | galeri | prestasi | articles | bidang | anggota | kalender | admins | dst
  entity_id text,
  description text,
  created_at timestamptz default now()
);

alter table activity_logs enable row level security;

drop policy if exists "admin insert activity_logs" on activity_logs;
create policy "admin insert activity_logs" on activity_logs for insert
  with check (is_admin());

drop policy if exists "admin read activity_logs" on activity_logs;
create policy "admin read activity_logs" on activity_logs for select
  using (is_admin());
-- Sengaja TIDAK ada policy update/delete — log tidak boleh diubah siapa pun lewat API.

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/promote_two_to_super_admin.sql
-- ----------------------------------------------------------------------------
-- Jadikan kedua akun ini Super Admin.
-- Kalau baris admins-nya belum ada sama sekali, jalankan dulu
-- add_two_more_admins.sql, baru jalankan ini.

update admins
set role = 'super_admin', is_active = true, updated_at = now()
where email = 'ukkrispi@ar-raniry.ac.id';

update admins
set role = 'super_admin', is_active = true, updated_at = now()
where email = 'belqis2029@gmail.com';

-- Cek hasilnya:
select email, role, is_active from admins
where email in ('ukkrispi@ar-raniry.ac.id', 'belqis2029@gmail.com');

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/rbac_admin_management.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- RBAC PENUH: is_active, proteksi diri-sendiri, proteksi super_admin
-- terakhir, fungsi undang admin baru.
-- Aman dijalankan berkali-kali (idempotent). Tidak menghapus data.
-- ================================================================

-- ---------- A. Kolom tambahan ----------
alter table admins add column if not exists is_active boolean not null default true;
alter table admins add column if not exists updated_at timestamptz default now();

-- ---------- B. is_admin() / is_super_admin() sekarang cek is_active juga ----------
-- (Ini otomatis membuat admin yang dinonaktifkan langsung kehilangan akses
-- ke SEMUA fitur admin di seluruh situs, bukan cuma /admin/admins.)
create or replace function is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from admins where id = auth.uid() and coalesce(is_active, true) = true
  );
$$;

create or replace function is_super_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from admins
    where id = auth.uid() and role = 'super_admin' and coalesce(is_active, true) = true
  );
$$;

-- ---------- C. Proteksi: tidak bisa ubah/hapus diri sendiri,
--              tidak bisa menyisakan nol super_admin aktif ----------
create or replace function admins_protect_self_and_last_super()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  active_super_count int;
begin
  if tg_op = 'DELETE' then
    if old.id = auth.uid() then
      raise exception 'Tidak bisa menghapus akun sendiri.';
    end if;
    if old.role = 'super_admin' and old.is_active then
      select count(*) into active_super_count from admins
        where role = 'super_admin' and is_active = true and id <> old.id;
      if active_super_count = 0 then
        raise exception 'Minimal harus ada satu Super Admin aktif.';
      end if;
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' then
    if old.id = auth.uid()
       and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
      raise exception 'Tidak bisa mengubah role atau status akun sendiri.';
    end if;
    if old.role = 'super_admin' and old.is_active
       and (new.role <> 'super_admin' or new.is_active = false) then
      select count(*) into active_super_count from admins
        where role = 'super_admin' and is_active = true and id <> old.id;
      if active_super_count = 0 then
        raise exception 'Minimal harus ada satu Super Admin aktif.';
      end if;
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_admins_protect on admins;
create trigger trg_admins_protect
  before update or delete on admins
  for each row execute function admins_protect_self_and_last_super();

-- ---------- D. Undang admin baru lewat email ----------
-- Orang yang diundang harus SUDAH punya akun Supabase Auth (dibuat lewat
-- Authentication > Add User di dashboard, atau lewat signup sendiri).
-- Fungsi ini hanya mendaftarkan email tsb sebagai admin di tabel admins.
create or replace function add_admin_by_email(p_email text, p_role text)
returns admins
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
  result admins;
begin
  if not is_super_admin() then
    raise exception 'Hanya Super Admin yang boleh menambah admin.';
  end if;
  if p_role not in ('super_admin', 'admin') then
    raise exception 'Role tidak valid.';
  end if;

  select id into target_id from auth.users where email = p_email;
  if target_id is null then
    raise exception 'Belum ada akun dengan email ini. Buat dulu lewat Authentication > Add User di Supabase, baru undang lagi di sini.';
  end if;

  insert into admins (id, email, name, role, is_active)
  values (target_id, p_email, split_part(p_email, '@', 1), p_role, true)
  on conflict (id) do update
    set role = excluded.role, is_active = true, updated_at = now()
  returning * into result;

  return result;
end;
$$;

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/schema.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- UKK RISPI website — schema untuk sistem admin/penonton
-- Jalankan seluruh file ini sekali di Supabase SQL Editor.
-- ================================================================

create extension if not exists "pgcrypto";

-- ---------- Tabel admins (allowlist) ----------
create table if not exists admins (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  name text,
  created_at timestamptz default now()
);

-- ---------- Pimpinan Inti ----------
create table if not exists pimpinan_inti (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  photo_url text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

-- ---------- Bidang ----------
create table if not exists bidang (
  id uuid primary key default gen_random_uuid(),
  index_no text,
  title text not null,
  description text,
  ketua text,
  photo_url text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

create table if not exists bidang_anggota (
  id uuid primary key default gen_random_uuid(),
  bidang_id uuid references bidang(id) on delete cascade,
  name text not null,
  sort_order int default 0
);

-- ---------- Prestasi ----------
create table if not exists prestasi (
  id uuid primary key default gen_random_uuid(),
  year text,
  rank text,
  rank_class text,          -- 'gold' | 'silver' | 'outline'
  title text,
  competition text,
  level text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

-- ---------- Publikasi ----------
create table if not exists publikasi (
  id uuid primary key default gen_random_uuid(),
  title text,
  meta text,
  badge text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

-- ---------- Galeri ----------
create table if not exists galeri (
  id uuid primary key default gen_random_uuid(),
  title text,
  date_label text,
  photo_url text,
  sort_order int default 0,
  updated_at timestamptz default now()
);

-- ---------- Kontak (baris tunggal) ----------
create table if not exists kontak (
  id int primary key default 1,
  alamat text,
  kerja_sama text,
  instagram text,
  form_url text,
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);
insert into kontak (id, alamat, kerja_sama, instagram, form_url)
  values (1, 'Gedung FTK, Kampus UIN Ar-Raniry, Banda Aceh, Indonesia', '+62 8xx-xxxx-xxxx', '@rispi.arraniry', '')
  on conflict (id) do nothing;

-- ---------- Visi & Misi (baris tunggal) ----------
create table if not exists visi_misi (
  id int primary key default 1,
  visi text,
  misi text,
  updated_at timestamptz default now(),
  constraint single_row check (id = 1)
);
insert into visi_misi (id, visi, misi)
  values (1, '', '')
  on conflict (id) do nothing;

-- ================================================================
-- Row Level Security: semua orang boleh baca, hanya admin boleh tulis
-- ================================================================

alter table pimpinan_inti enable row level security;
alter table bidang enable row level security;
alter table bidang_anggota enable row level security;
alter table prestasi enable row level security;
alter table publikasi enable row level security;
alter table galeri enable row level security;
alter table kontak enable row level security;
alter table visi_misi enable row level security;
alter table admins enable row level security;

-- Baca publik untuk semua tabel konten
create policy "public read pimpinan_inti" on pimpinan_inti for select using (true);
create policy "public read bidang" on bidang for select using (true);
create policy "public read bidang_anggota" on bidang_anggota for select using (true);
create policy "public read prestasi" on prestasi for select using (true);
create policy "public read publikasi" on publikasi for select using (true);
create policy "public read galeri" on galeri for select using (true);
create policy "public read kontak" on kontak for select using (true);
create policy "public read visi_misi" on visi_misi for select using (true);

-- Tulis (insert/update/delete) hanya untuk yang terdaftar di admins
create policy "admin write pimpinan_inti" on pimpinan_inti for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));
create policy "admin write bidang" on bidang for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));
create policy "admin write bidang_anggota" on bidang_anggota for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));
create policy "admin write prestasi" on prestasi for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));
create policy "admin write publikasi" on publikasi for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));
create policy "admin write galeri" on galeri for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));
create policy "admin write kontak" on kontak for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));
create policy "admin write visi_misi" on visi_misi for all
  using (exists (select 1 from admins where id = auth.uid()))
  with check (exists (select 1 from admins where id = auth.uid()));

-- Tabel admins: admin cuma boleh lihat daftar admin, tidak ada yang boleh insert dari client
create policy "admin read admins" on admins for select
  using (exists (select 1 from admins a where a.id = auth.uid()));

-- ================================================================
-- Storage policies untuk bucket "media" (buat bucket-nya dulu manual
-- lewat menu Storage sebelum menjalankan bagian ini)
-- ================================================================
create policy "public read media" on storage.objects for select
  using (bucket_id = 'media');
create policy "admin upload media" on storage.objects for insert
  with check (bucket_id = 'media' and exists (select 1 from admins where id = auth.uid()));
create policy "admin update media" on storage.objects for update
  using (bucket_id = 'media' and exists (select 1 from admins where id = auth.uid()));
create policy "admin delete media" on storage.objects for delete
  using (bucket_id = 'media' and exists (select 1 from admins where id = auth.uid()));

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/seed_divisi_data.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- Isi ulang data Pimpinan Inti, Bidang, dan Anggota Bidang.
-- Aman dijalankan berkali-kali — hanya mengisi kalau tabelnya masih
-- kosong (tidak akan menduplikasi kalau kamu sudah pernah menambah
-- data sendiri lewat tombol "+ Tambah" di website).
-- ================================================================

-- ---------- Pimpinan Inti ----------
insert into pimpinan_inti (name, role, sort_order)
select * from (values
  ('Riziq Elfathir', 'Ketua Umum', 0),
  ('Nahzafusy Syima', 'Sekretaris Umum', 1),
  ('Cut Meutia', 'Bendahara Umum', 2)
) as v(name, role, sort_order)
where not exists (select 1 from pimpinan_inti);

-- ---------- Bidang ----------
insert into bidang (index_no, title, description, ketua, sort_order)
select * from (values
  ('01', 'Penelitian, Pengembangan, dan Publikasi Ilmiah',
   'Mendampingi riset, pengembangan program, dan publikasi karya ilmiah anggota.',
   'Nura Avadatis Sulha Hassan', 0),
  ('02', 'Pengembangan Sumber Daya Manusia',
   'Pembinaan, pelatihan, dan pengembangan kapasitas anggota RISPI.',
   'Muhammad Hani Syafiyyurrahman', 1),
  ('03', 'Hubungan Masyarakat dan Media',
   'Kerja sama eksternal, dokumentasi, dan pengelolaan media RISPI.',
   'Belqis Putri Fauzi', 2)
) as v(index_no, title, description, ketua, sort_order)
where not exists (select 1 from bidang);

-- ---------- Anggota per Bidang ----------
insert into bidang_anggota (bidang_id, name, sort_order)
select b.id, v.name, v.sort_order
from (values
  ('Penelitian, Pengembangan, dan Publikasi Ilmiah', 'Abe Yafi Muqaddas', 0),
  ('Penelitian, Pengembangan, dan Publikasi Ilmiah', 'Teuku Ananta Aulia', 1),
  ('Penelitian, Pengembangan, dan Publikasi Ilmiah', 'Nadzli Dhea Syahrani', 2),
  ('Pengembangan Sumber Daya Manusia', 'Dimas Sagara', 0),
  ('Pengembangan Sumber Daya Manusia', 'Nabila Ramadhania', 1),
  ('Pengembangan Sumber Daya Manusia', 'Seri Minta', 2),
  ('Pengembangan Sumber Daya Manusia', 'Naila Nazira', 3),
  ('Hubungan Masyarakat dan Media', 'Nadhifah Azzuhra', 0),
  ('Hubungan Masyarakat dan Media', 'Nailatul Athiah', 1),
  ('Hubungan Masyarakat dan Media', 'Farah Munira', 2),
  ('Hubungan Masyarakat dan Media', 'Radhwa Taqiyya', 3),
  ('Hubungan Masyarakat dan Media', 'Zaitun Ramadhani', 4)
) as v(bidang_title, name, sort_order)
join bidang b on b.title = v.bidang_title
where not exists (select 1 from bidang_anggota);

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/seed_publikasi_real_data.sql
-- ----------------------------------------------------------------------------
-- ================================================================
-- Perbaiki data Publikasi jadi data asli (bukan placeholder karangan).
-- Semua ditandai status='draft' karena naskah-naskah ini masih dalam
-- proses/belum terbit -- JANGAN diklaim sudah terindeks SINTA/Scopus
-- sampai benar-benar terbit. Ganti ke 'published' + isi badge index
-- yang benar nanti kalau sudah resmi terbit.
--
-- Aman dijalankan berkali-kali: hanya mengisi kalau tabel publikasi
-- masih kosong, supaya tidak menduplikasi/menimpa entri yang sudah
-- kamu tambah/edit manual di website.
-- ================================================================

insert into publikasi (title, meta, badge, status, sort_order)
select * from (values
  (
    'Biblioterapi Naratif dan Resiliensi Psikologis',
    'Analisis karakter Han Sooyoung & Kim Dokja (Omniscient Reader''s Viewpoint)',
    'Dalam Proses',
    'draft',
    0
  ),
  (
    'Persepsi Publik mengenai Dampak Pengurangan Anggaran Pendidikan terhadap Kesejahteraan Psikologis Siswa: Analisis Sentimen Komentar YouTube Berbasis Machine Learning',
    'Kolaborasi penelitian',
    'Dalam Proses',
    'draft',
    1
  ),
  (
    'Universal Design for Learning: Solusi Sistemik Stigma Neurodivergensi dalam Pendidikan Indonesia',
    'Kolaborasi dengan rekan dan dosen pembimbing',
    'Dalam Proses',
    'draft',
    2
  ),
  (
    'Determinan Psikologis Perilaku Pro-Lingkungan Mahasiswa (Studi Mikroplastik)',
    'Bersama Raihana Jinan Ullya, Xyty Malycha Vandana Kesuma, Aulia Rohendi',
    'Siap Submit',
    'draft',
    3
  )
) as v(title, meta, badge, status, sort_order)
where not exists (select 1 from publikasi);

-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/update_instagram_handle.sql
-- ----------------------------------------------------------------------------
update kontak set instagram = '@ukkrispi', updated_at = now() where id = 1;



-- ----------------------------------------------------------------------------
-- SUMBER FILE: supabase/add_divisi_publikasi_module.sql
-- ----------------------------------------------------------------------------
-- ============================================================================
-- UKK RISPI UIN AR-RANIRY — ADDITIONAL DEVELOPMENT MODULE: DIVISI PUBLIKASI
-- Publication Workspace: Editorial Management, Calendar, Writing Archive,
-- Editorial Review, Public Relations Management, Analytics, Dynamic Role
-- Assignments, & Blogger Publication Metadata Tracking.
--
-- Catatan Audit Database:
-- - Menggunakan tabel yang sudah ada: `admins`, `is_admin()`, `is_super_admin()`,
--   `activity_logs` (immutable trigger), dan `auth.users`.
-- - Tidak mengubah atau merusak sistem autentikasi, `admins`, atau fitur admin lama.
-- - Menggunakan relasi FK (`on delete cascade` / `on delete set null`), CHECK
--   constraints, helper functions RBAC/Publikasi, index, dan RLS policies.
-- - Aman dijalankan ulang (idempotent).
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PENUGASAN ANGGOTA / PERAN DIVISI PUBLIKASI (DINAMIS, TIDAK DIKUNCI)
-- ----------------------------------------------------------------------------
-- Mendukung beberapa anggota dari `admins` (atau user terdaftar) dengan
-- tanggung jawab yang dapat diubah kapan saja:
-- - `head`       : Ketua Divisi Publikasi (prioritas, penugasan, review, approve)
-- - `review_recap`: Fokus resensi dan rekap kegiatan
-- - `research_pr`: Fokus kajian, analisis, informasi resmi, dan humas
-- - `writer`     : Penulis / kontributor artikel, opini, esai, press release
create table if not exists publikasi_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null,
  focus_role text not null default 'writer' check (
    focus_role in ('head', 'review_recap', 'research_pr', 'writer')
  ),
  can_approve boolean not null default false,
  can_manage_pr boolean not null default false,
  is_active boolean not null default true,
  notes text not null default '',
  assigned_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. EDITORIAL MANAGEMENT & WRITING ARCHIVE (NASKAH / PEKERJAAN EDITORIAL)
-- ----------------------------------------------------------------------------
-- Status minimal sesuai spesifikasi:
-- Idea, Assigned, Drafting, Under Review, Revision, Approved, Published, Archived
create table if not exists publikasi_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null default '',
  rubric_type text not null default 'Artikel' check (
    rubric_type in (
      'Artikel',
      'Opini',
      'Esai',
      'Resensi',
      'Press Release',
      'Kajian & Analisis',
      'Rekap Kegiatan',
      'Informasi Organisasi'
    )
  ),
  status text not null default 'Idea' check (
    status in (
      'Idea',
      'Assigned',
      'Drafting',
      'Under Review',
      'Revision',
      'Approved',
      'Published',
      'Archived'
    )
  ),
  priority text not null default 'Normal' check (
    priority in ('Rendah', 'Normal', 'Tinggi', 'Mendesak')
  ),
  assignee_id uuid references auth.users(id) on delete set null,
  reviewer_id uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  deadline date,
  scheduled_publish_at timestamptz,
  document_url text not null default '',
  references_list text not null default '',
  editorial_notes text not null default '',
  revision_notes text not null default '',
  -- Integrasi metadata publikasi Blogger (Blogger tetap menjadi CMS terbit)
  blogger_post_url text not null default '',
  blogger_post_id text not null default '',
  blogger_publish_status text not null default 'not_published' check (
    blogger_publish_status in ('not_published', 'scheduled', 'published')
  ),
  published_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. EDITORIAL REVIEW CHECKLIST & RIWAYAT PERUBAHAN STATUS
-- ----------------------------------------------------------------------------
create table if not exists publikasi_reviews (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references publikasi_items(id) on delete cascade,
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewer_name text not null default '',
  check_fact_accuracy boolean not null default false,
  check_clarity boolean not null default false,
  check_structure boolean not null default false,
  check_grammar boolean not null default false,
  check_org_identity boolean not null default false,
  check_references boolean not null default false,
  final_approved boolean not null default false,
  decision_status text not null default 'Under Review' check (
    decision_status in ('Under Review', 'Revision', 'Approved', 'Published')
  ),
  revision_feedback text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists publikasi_status_history (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references publikasi_items(id) on delete cascade,
  from_status text,
  to_status text not null check (
    to_status in (
      'Idea',
      'Assigned',
      'Drafting',
      'Under Review',
      'Revision',
      'Approved',
      'Published',
      'Archived'
    )
  ),
  changed_by uuid references auth.users(id) on delete set null,
  actor_label text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. PUBLIC RELATIONS (HUMAS EKSTERNAL) & DOKUMENTASI RILIS / SURAT
-- ----------------------------------------------------------------------------
create table if not exists publikasi_pr_contacts (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  organization text not null default '',
  role_title text not null default '',
  category text not null default 'Mitra Akademik' check (
    category in (
      'Media Kampus',
      'Media Eksternal',
      'Mitra Akademik',
      'Lembaga / Instansi',
      'Narasumber / Pakar',
      'Komunitas Riset'
    )
  ),
  email text not null default '',
  phone text not null default '',
  cooperation_notes text not null default '',
  is_restricted boolean not null default true,
  owner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists publikasi_pr_logs (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references publikasi_pr_contacts(id) on delete set null,
  log_type text not null default 'Komunikasi' check (
    log_type in ('Komunikasi', 'Kerja Sama', 'Surat & Dokumen', 'Rilis Informasi')
  ),
  subject text not null,
  summary text not null default '',
  document_url text not null default '',
  release_url text not null default '',
  interaction_date date not null default current_date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. FUNGSI HELPER KEAMANAN & OTORISASI DIVISI PUBLIKASI
-- ----------------------------------------------------------------------------
create or replace function is_publikasi_member()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select is_admin() and exists (
    select 1 from publikasi_members
    where user_id = auth.uid() and is_active = true
  );
$$;

create or replace function is_publikasi_lead()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select is_super_admin() or (
    is_admin() and exists (
      select 1 from publikasi_members
      where user_id = auth.uid()
        and is_active = true
        and (focus_role = 'head' or can_approve = true)
    )
  );
$$;

create or replace function can_access_pr_contacts()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select is_super_admin() or (
    is_admin() and exists (
      select 1 from publikasi_members
      where user_id = auth.uid()
        and is_active = true
        and (focus_role in ('head', 'research_pr') or can_manage_pr = true)
    )
  );
$$;

create or replace function publikasi_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_publikasi_members_updated on publikasi_members;
create trigger trg_publikasi_members_updated
  before update on publikasi_members
  for each row execute function publikasi_touch_updated_at();

drop trigger if exists trg_publikasi_items_updated on publikasi_items;
create trigger trg_publikasi_items_updated
  before update on publikasi_items
  for each row execute function publikasi_touch_updated_at();

drop trigger if exists trg_publikasi_pr_contacts_updated on publikasi_pr_contacts;
create trigger trg_publikasi_pr_contacts_updated
  before update on publikasi_pr_contacts
  for each row execute function publikasi_touch_updated_at();

-- Catat riwayat status otomatis saat `status` pada `publikasi_items` berubah
create or replace function publikasi_record_status_history()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor text;
begin
  select coalesce(email, auth.uid()::text, 'system') into v_actor
  from auth.users where id = auth.uid();

  if tg_op = 'INSERT' then
    insert into publikasi_status_history (
      item_id, from_status, to_status, changed_by, actor_label, note
    ) values (
      new.id, null, new.status, auth.uid(), coalesce(v_actor, 'system'), 'Item editorial dibuat'
    );
    return new;
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'Published' and new.published_at is null then
      new.published_at = now();
    end if;
    if new.status = 'Archived' and new.archived_at is null then
      new.archived_at = now();
    end if;
    insert into publikasi_status_history (
      item_id, from_status, to_status, changed_by, actor_label, note
    ) values (
      new.id,
      old.status,
      new.status,
      auth.uid(),
      coalesce(v_actor, 'system'),
      coalesce(nullif(trim(new.revision_notes), ''), 'Perubahan status alur editorial')
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_publikasi_status_history on publikasi_items;
create trigger trg_publikasi_status_history
  after insert or update on publikasi_items
  for each row execute function publikasi_record_status_history();

-- ----------------------------------------------------------------------------
-- 6. INDEXES
-- ----------------------------------------------------------------------------
create index if not exists idx_pub_members_user on publikasi_members(user_id, is_active);
create index if not exists idx_pub_items_status_deadline on publikasi_items(status, deadline);
create index if not exists idx_pub_items_assignee on publikasi_items(assignee_id, status);
create index if not exists idx_pub_items_rubric on publikasi_items(rubric_type);
create index if not exists idx_pub_reviews_item on publikasi_reviews(item_id, created_at desc);
create index if not exists idx_pub_history_item on publikasi_status_history(item_id, created_at desc);
create index if not exists idx_pub_pr_contacts_cat on publikasi_pr_contacts(category);
create index if not exists idx_pub_pr_logs_contact on publikasi_pr_logs(contact_id, interaction_date desc);

-- ----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table publikasi_members enable row level security;
alter table publikasi_items enable row level security;
alter table publikasi_reviews enable row level security;
alter table publikasi_status_history enable row level security;
alter table publikasi_pr_contacts enable row level security;
alter table publikasi_pr_logs enable row level security;

-- `publikasi_members`: admin dapat membaca daftar peran divisi; ketua divisi / super_admin mengelola
drop policy if exists "admin read publikasi_members" on publikasi_members;
create policy "admin read publikasi_members"
  on publikasi_members for select
  using (is_admin());

drop policy if exists "lead insert publikasi_members" on publikasi_members;
create policy "lead insert publikasi_members"
  on publikasi_members for insert
  with check (is_publikasi_lead());

drop policy if exists "lead update publikasi_members" on publikasi_members;
create policy "lead update publikasi_members"
  on publikasi_members for update
  using (is_publikasi_lead())
  with check (is_publikasi_lead());

drop policy if exists "lead delete publikasi_members" on publikasi_members;
create policy "lead delete publikasi_members"
  on publikasi_members for delete
  using (is_super_admin());

-- `publikasi_items`: akses dibatasi ke anggota divisi publikasi aktif atau super_admin
drop policy if exists "pub member read publikasi_items" on publikasi_items;
create policy "pub member read publikasi_items"
  on publikasi_items for select
  using (is_publikasi_member() or is_super_admin());

drop policy if exists "pub member insert publikasi_items" on publikasi_items;
create policy "pub member insert publikasi_items"
  on publikasi_items for insert
  with check (is_publikasi_member() or is_super_admin());

drop policy if exists "pub member update publikasi_items" on publikasi_items;
create policy "pub member update publikasi_items"
  on publikasi_items for update
  using (is_publikasi_member() or is_super_admin())
  with check (is_publikasi_member() or is_super_admin());

drop policy if exists "pub lead delete publikasi_items" on publikasi_items;
create policy "pub lead delete publikasi_items"
  on publikasi_items for delete
  using (is_publikasi_lead());

-- `publikasi_reviews` & `publikasi_status_history`
drop policy if exists "pub member read publikasi_reviews" on publikasi_reviews;
create policy "pub member read publikasi_reviews"
  on publikasi_reviews for select
  using (is_publikasi_member() or is_super_admin());

drop policy if exists "pub member insert publikasi_reviews" on publikasi_reviews;
create policy "pub member insert publikasi_reviews"
  on publikasi_reviews for insert
  with check (is_publikasi_member() or is_super_admin());

drop policy if exists "pub lead update publikasi_reviews" on publikasi_reviews;
create policy "pub lead update publikasi_reviews"
  on publikasi_reviews for update
  using (is_publikasi_lead())
  with check (is_publikasi_lead());

drop policy if exists "pub member read publikasi_status_history" on publikasi_status_history;
create policy "pub member read publikasi_status_history"
  on publikasi_status_history for select
  using (is_publikasi_member() or is_super_admin());

drop policy if exists "pub member insert publikasi_status_history" on publikasi_status_history;
create policy "pub member insert publikasi_status_history"
  on publikasi_status_history for insert
  with check (is_publikasi_member() or is_super_admin());

-- `publikasi_pr_contacts`: privasi kontak eksternal dibatasi untuk role humas / ketua divisi / super_admin
drop policy if exists "pr authorized read publikasi_pr_contacts" on publikasi_pr_contacts;
create policy "pr authorized read publikasi_pr_contacts"
  on publikasi_pr_contacts for select
  using (can_access_pr_contacts());

drop policy if exists "pr authorized insert publikasi_pr_contacts" on publikasi_pr_contacts;
create policy "pr authorized insert publikasi_pr_contacts"
  on publikasi_pr_contacts for insert
  with check (can_access_pr_contacts());

drop policy if exists "pr authorized update publikasi_pr_contacts" on publikasi_pr_contacts;
create policy "pr authorized update publikasi_pr_contacts"
  on publikasi_pr_contacts for update
  using (can_access_pr_contacts())
  with check (can_access_pr_contacts());

drop policy if exists "pr lead delete publikasi_pr_contacts" on publikasi_pr_contacts;
create policy "pr lead delete publikasi_pr_contacts"
  on publikasi_pr_contacts for delete
  using (is_publikasi_lead());

-- `publikasi_pr_logs`: anggota divisi publikasi dapat membaca arsip rilis/dokumen, tulis dibatasi role humas/ketua
drop policy if exists "pub member read publikasi_pr_logs" on publikasi_pr_logs;
create policy "pub member read publikasi_pr_logs"
  on publikasi_pr_logs for select
  using (is_publikasi_member() or is_super_admin());

drop policy if exists "pr authorized insert publikasi_pr_logs" on publikasi_pr_logs;
create policy "pr authorized insert publikasi_pr_logs"
  on publikasi_pr_logs for insert
  with check (can_access_pr_contacts());

drop policy if exists "pr authorized update publikasi_pr_logs" on publikasi_pr_logs;
create policy "pr authorized update publikasi_pr_logs"
  on publikasi_pr_logs for update
  using (can_access_pr_contacts())
  with check (can_access_pr_contacts());

drop policy if exists "pr lead delete publikasi_pr_logs" on publikasi_pr_logs;
create policy "pr lead delete publikasi_pr_logs"
  on publikasi_pr_logs for delete
  using (is_publikasi_lead());
