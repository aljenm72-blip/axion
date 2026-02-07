create table public.vault_entries (
  vault_id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users(id),

  registry_id uuid not null references public.registry_entries(registry_id) on delete cascade,

  storage_path text not null,           -- path in Supabase Storage (encrypted blob)

  created_at timestamptz not null default now(),

  locked boolean not null default false -- after one re-download, lock = true
);

create index vault_entries_user_idx
  on public.vault_entries(user_id);

create index vault_entries_registry_idx
  on public.vault_entries(registry_id);

alter table public.vault_entries enable row level security;

-- User can only see their own vault metadata
create policy "vault_select_own"
on public.vault_entries
for select
using (auth.uid() = user_id);