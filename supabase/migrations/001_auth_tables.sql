-- Table for password reset tokens
create table if not exists public.password_reset_tokens (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,

  -- hash of reset token (never store raw token)
  token_hash text not null,

  expires_at timestamptz not null,
  created_at timestamptz not null default now(),

  used boolean not null default false
);

-- Indexes for reset tokens
create index if not exists idx_reset_token_hash
  on public.password_reset_tokens(token_hash);

create index if not exists idx_reset_expires
  on public.password_reset_tokens(expires_at);

create index if not exists idx_reset_user_id
  on public.password_reset_tokens(user_id);

-- RLS (usually accessed via service role only)
alter table public.password_reset_tokens enable row level security;

-- Optional: lock down completely for anon/authed, only service role can use it
-- create policy "password_reset_tokens_no_select"
-- on public.password_reset_tokens
-- for select
-- using (false);
--
-- create policy "password_reset_tokens_no_insert"
-- on public.password_reset_tokens
-- for insert
-- with check (false);
--
-- create policy "password_reset_tokens_no_update"
-- on public.password_reset_tokens
-- for update
-- using (false)
-- with check (false);
-- Table for storing per-login 2FA codes (email OTP)
create table if not exists public.twofa_codes (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,

  -- bcrypt/argon2 hash of 6-digit code
  code_hash text not null,

  expires_at timestamptz not null,
  created_at timestamptz not null default now(),

  -- At most one active code per user at a time
  constraint twofa_codes_user_unique unique (user_id)
);

-- Helpful indexes
create index if not exists idx_twofa_email
  on public.twofa_codes(email);

create index if not exists idx_twofa_expires
  on public.twofa_codes(expires_at);

create index if not exists idx_twofa_user_id
  on public.twofa_codes(user_id);

-- RLS (you'll usually use service role in edge functions)
alter table public.twofa_codes enable row level security;

-- Optional: if you ever need client-side reads, restrict to own rows
-- create policy "twofa_select_own"
-- on public.twofa_codes
-- for select
-- using (auth.uid() = user_id);
