-- Sincronización bancaria (Enable Banking, PSD2).
-- Idempotente: se puede ejecutar más de una vez.

-- Conexiones: una por banco autorizado. El session_id solo sirve junto con la
-- clave privada de la aplicación, que vive como secreto en el servidor.
create table if not exists public.bank_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bank text not null,                       -- 'santander', 'ing', ...
  aspsp_name text not null,                 -- nombre del banco en Enable Banking
  aspsp_country text not null default 'ES',
  status text not null default 'pending',   -- pending | active | expired | error
  state text,                               -- valor anti-CSRF mientras está 'pending'
  session_id text,
  accounts jsonb not null default '[]'::jsonb,   -- [{uid, iban, name}]
  valid_until timestamptz,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bank_connections_user_idx on public.bank_connections(user_id);

alter table public.bank_connections enable row level security;

drop policy if exists "bank_connections_select_own" on public.bank_connections;
create policy "bank_connections_select_own" on public.bank_connections
  for select using (auth.uid() = user_id);

drop policy if exists "bank_connections_delete_own" on public.bank_connections;
create policy "bank_connections_delete_own" on public.bank_connections
  for delete using (auth.uid() = user_id);
-- Altas y cambios solo desde la función del servidor (service role).

-- Movimientos tal cual llegan del banco. Nunca se modifican sus importes:
-- solo se marca si ya se han revisado en la app.
create table if not exists public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid references public.bank_connections(id) on delete set null,
  bank text not null,
  account_uid text,
  external_id text not null,                -- id estable del movimiento en el banco
  booking_date date not null,
  amount numeric(12,2) not null,            -- con signo: negativo = cargo
  currency text not null default 'EUR',
  concepto text not null default '',
  raw jsonb,
  reviewed boolean not null default false,  -- ya pasó por la pantalla de revisión
  created_at timestamptz not null default now(),
  unique (user_id, external_id)
);

create index if not exists bank_transactions_pending_idx
  on public.bank_transactions(user_id, reviewed, booking_date);

alter table public.bank_transactions enable row level security;

drop policy if exists "bank_transactions_select_own" on public.bank_transactions;
create policy "bank_transactions_select_own" on public.bank_transactions
  for select using (auth.uid() = user_id);

drop policy if exists "bank_transactions_update_own" on public.bank_transactions;
create policy "bank_transactions_update_own" on public.bank_transactions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- updated_at automático en conexiones
create or replace function public.bank_connections_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists bank_connections_touch on public.bank_connections;
create trigger bank_connections_touch
  before update on public.bank_connections
  for each row execute function public.bank_connections_touch();

-- Desde la app solo se puede cambiar la marca de revisado, nunca el importe ni el concepto.
revoke update on public.bank_transactions from authenticated;
grant update (reviewed) on public.bank_transactions to authenticated;
