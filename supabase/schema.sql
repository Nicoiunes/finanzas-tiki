-- Finanzas Tiki v2 — schema multiusuario
-- Correr una sola vez en Supabase: Project → SQL Editor → pegar todo → Run.
-- Requiere que "Confirm email" esté desactivado en Authentication → Providers → Email
-- para que el signup de email+contraseña no quede pendiente de verificación.

-- ============================================================
-- 1. Tablas
-- ============================================================

create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name         text not null,
  amount       numeric not null check (amount > 0),
  currency     text not null check (currency in ('ARS', 'USD')),
  deadline     date not null,
  status       text not null default 'active' check (status in ('active', 'completed', 'archived')),
  created_at   timestamptz not null default now(),
  completed_at timestamptz
);

create table public.incomes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month      text not null, -- 'YYYY-MM'
  salary     numeric not null default 0 check (salary >= 0),
  bonus      numeric not null default 0 check (bonus >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, month)
);

create table public.movements (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date        date not null,
  amount      numeric not null check (amount > 0),
  type        text not null check (type in ('life', 'invest', 'save')),
  subcategory text not null,
  description text not null default '',
  goal_id     uuid references public.goals(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.user_settings (
  user_id        uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  invest_percent int not null default 27 check (invest_percent between 0 and 100),
  exchange_rate  numeric not null default 1000 check (exchange_rate > 0),
  theme          text not null default 'system' check (theme in ('light', 'dark', 'system')),
  updated_at     timestamptz not null default now()
);

create index movements_user_date_idx on public.movements (user_id, date);
create index movements_user_type_idx on public.movements (user_id, type);
create index incomes_user_month_idx on public.incomes (user_id, month);

-- ============================================================
-- 2. Row Level Security — cada usuario solo ve/edita sus propias filas
-- ============================================================

alter table public.goals         enable row level security;
alter table public.incomes       enable row level security;
alter table public.movements     enable row level security;
alter table public.user_settings enable row level security;

create policy "goals_select_own" on public.goals for select using (user_id = auth.uid());
create policy "goals_insert_own" on public.goals for insert with check (user_id = auth.uid());
create policy "goals_update_own" on public.goals for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "goals_delete_own" on public.goals for delete using (user_id = auth.uid());

create policy "incomes_select_own" on public.incomes for select using (user_id = auth.uid());
create policy "incomes_insert_own" on public.incomes for insert with check (user_id = auth.uid());
create policy "incomes_update_own" on public.incomes for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "incomes_delete_own" on public.incomes for delete using (user_id = auth.uid());

create policy "movements_select_own" on public.movements for select using (user_id = auth.uid());
create policy "movements_insert_own" on public.movements for insert with check (user_id = auth.uid());
create policy "movements_update_own" on public.movements for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "movements_delete_own" on public.movements for delete using (user_id = auth.uid());

create policy "user_settings_select_own" on public.user_settings for select using (user_id = auth.uid());
create policy "user_settings_insert_own" on public.user_settings for insert with check (user_id = auth.uid());
create policy "user_settings_update_own" on public.user_settings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "user_settings_delete_own" on public.user_settings for delete using (user_id = auth.uid());

-- ============================================================
-- 3. Función: importar datos legacy de localStorage (una sola vez por cuenta)
-- ============================================================

create or replace function public.import_legacy_data(
  p_goals     jsonb,
  p_incomes   jsonb,
  p_movements jsonb
) returns void
language plpgsql
security invoker
as $$
begin
  if exists (select 1 from public.goals where user_id = auth.uid())
     or exists (select 1 from public.incomes where user_id = auth.uid())
     or exists (select 1 from public.movements where user_id = auth.uid()) then
    raise exception 'La cuenta ya tiene datos, no se puede importar.';
  end if;

  insert into public.goals (id, user_id, name, amount, currency, deadline, status, created_at, completed_at)
  select
    (g->>'id')::uuid, auth.uid(), g->>'name', (g->>'amount')::numeric, g->>'currency',
    (g->>'deadline')::date, g->>'status',
    to_timestamp((g->>'createdAt')::bigint / 1000.0),
    case when g->>'completedAt' is null then null else to_timestamp((g->>'completedAt')::bigint / 1000.0) end
  from jsonb_array_elements(p_goals) g;

  insert into public.incomes (id, user_id, month, salary, bonus, created_at)
  select
    (i->>'id')::uuid, auth.uid(), i->>'month', (i->>'salary')::numeric, (i->>'bonus')::numeric,
    to_timestamp((i->>'createdAt')::bigint / 1000.0)
  from jsonb_array_elements(p_incomes) i;

  insert into public.movements (id, user_id, date, amount, type, subcategory, description, goal_id, created_at)
  select
    (m->>'id')::uuid, auth.uid(), (m->>'date')::date, (m->>'amount')::numeric, m->>'type',
    m->>'subcategory', coalesce(m->>'description', ''), nullif(m->>'goalId', '')::uuid,
    to_timestamp((m->>'createdAt')::bigint / 1000.0)
  from jsonb_array_elements(p_movements) m;
end;
$$;

grant execute on function public.import_legacy_data to authenticated;
