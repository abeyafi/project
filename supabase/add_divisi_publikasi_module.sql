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
