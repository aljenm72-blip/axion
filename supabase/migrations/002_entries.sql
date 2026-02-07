create table public.registry_entries (
  registry_id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users(id),

  origincrest_id varchar(32) not null,  -- full OriginCrest ID (private)

  file_type text not null check (file_type in (
    'image','video','audio','document','AI Logic'
  )),

  category varchar(10) not null,        -- 'jpg','png','mp4','pdf','txt','md','yaml','yml', etc.

  full_hash_file char(64) not null,     -- SHA-256 of original file (never public)
  short_hash_file char(8) not null,     -- first 8 hex chars, public-safe preview

  full_hash_certificate char(64),       -- SHA-256 of GoldCard PDF (private)
  short_hash_certificate char(8),       -- first 8 chars of cert hash (public-safe)

  ai_dna_json jsonb not null,           -- technical metadata only (no content)

  file_size_bytes integer not null,

  timestamp_utc timestamptz not null,   -- client timestamp (UTC)
  uploaded_at timestamptz not null default now(), -- server timestamp

  package_type text not null check (package_type in ('BASIC','PRO')),

  vault_certificate_path text,          -- only for PRO: encrypted cert location (S3/Storage path)

  status text not null default 'active' check (status in ('active','burned','deprecated'))
);

-- Uniqueness: ONE full_hash_file = ONE file
create unique index registry_entries_full_hash_file_idx
  on public.registry_entries(full_hash_file);

-- Helpful index for public HashCheck
create index registry_entries_short_hash_file_idx
  on public.registry_entries(short_hash_file);

alter table public.registry_entries enable row level security;

-- User can only see their own registry rows (for dashboard etc.)
create policy "registry_select_own"
on public.registry_entries
for select
using (auth.uid() = user_id);