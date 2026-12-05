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
