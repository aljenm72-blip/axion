create table public.payments (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null references auth.users(id),

  provider text not null,               -- 'stripe','paypal', etc.
  provider_payment_id text not null,    -- Stripe payment_intent id, PayPal order id, etc.

  amount_cents integer not null,
  currency text not null default 'EUR',

  package_type text not null check (package_type in ('BASIC','PRO')),

  status text not null check (status in ('pending','succeeded','failed','refunded')),

  created_at timestamptz not null default now()
);

create unique index payments_provider_payment_id_idx
  on public.payments(provider_payment_id);

alter table public.payments enable row level security;

-- User can see their own payment history
create policy "payments_select_own"
on public.payments
for select
using (auth.uid() = user_id);