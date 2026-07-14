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

create table public.portfolio_positions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users(id) on delete cascade,
  asset_name            text not null,
  ticker                text not null,
  currency              text not null check (currency in ('ARS', 'USD')),
  quantity              numeric not null default 0 check (quantity >= 0),
  avg_price             numeric not null default 0 check (avg_price >= 0),
  current_price         numeric check (current_price is null or current_price >= 0),
  last_price_updated_at timestamptz, -- reservado para fase 2 (cotizaciones automáticas)
  created_at            timestamptz not null default now(),
  unique (user_id, ticker)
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

  -- Campos de operación de portafolio (compra/venta). Nulos para movimientos normales.
  position_id uuid references public.portfolio_positions(id) on delete set null,
  quantity    numeric check (quantity is null or quantity > 0),
  side        text check (side is null or side in ('buy', 'sell')),
  unit_price  numeric check (unit_price is null or unit_price > 0),

  created_at  timestamptz not null default now(),

  constraint movements_portfolio_fields_consistent check (
    (position_id is null and quantity is null and side is null and unit_price is null)
    or
    (position_id is not null and quantity is not null and side is not null and unit_price is not null and type = 'invest')
  )
);

create table public.user_settings (
  user_id        uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  invest_percent int not null default 27 check (invest_percent between 25 and 30),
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

alter table public.goals               enable row level security;
alter table public.incomes             enable row level security;
alter table public.movements           enable row level security;
alter table public.portfolio_positions enable row level security;
alter table public.user_settings       enable row level security;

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

create policy "portfolio_positions_select_own" on public.portfolio_positions for select using (user_id = auth.uid());
create policy "portfolio_positions_insert_own" on public.portfolio_positions for insert with check (user_id = auth.uid());
create policy "portfolio_positions_update_own" on public.portfolio_positions for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "portfolio_positions_delete_own" on public.portfolio_positions for delete using (user_id = auth.uid());

create policy "user_settings_select_own" on public.user_settings for select using (user_id = auth.uid());
create policy "user_settings_insert_own" on public.user_settings for insert with check (user_id = auth.uid());
create policy "user_settings_update_own" on public.user_settings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "user_settings_delete_own" on public.user_settings for delete using (user_id = auth.uid());

-- ============================================================
-- 3. Función: registrar compra/venta de portafolio de forma atómica
-- ============================================================

create or replace function public.record_portfolio_trade(
  p_position_id uuid,
  p_side        text,
  p_quantity    numeric,
  p_unit_price  numeric,
  p_date        date,
  p_description text default ''
) returns public.movements
language plpgsql
security invoker
as $$
declare
  v_pos      public.portfolio_positions;
  v_amount   numeric := p_quantity * p_unit_price;
  v_new_qty  numeric;
  v_new_avg  numeric;
  v_movement public.movements;
begin
  if p_side not in ('buy', 'sell') then
    raise exception 'Operación inválida: %', p_side;
  end if;
  if p_quantity <= 0 or p_unit_price <= 0 then
    raise exception 'Cantidad y precio unitario deben ser mayores a cero';
  end if;

  select * into v_pos
  from public.portfolio_positions
  where id = p_position_id and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Posición no encontrada';
  end if;

  if p_side = 'sell' and p_quantity > v_pos.quantity then
    raise exception 'No podés vender más cantidad de la que tenés (disponible: %)', v_pos.quantity;
  end if;

  if p_side = 'buy' then
    v_new_qty := v_pos.quantity + p_quantity;
    v_new_avg := ((v_pos.quantity * v_pos.avg_price) + v_amount) / v_new_qty;
  else
    v_new_qty := v_pos.quantity - p_quantity;
    v_new_avg := case when v_new_qty = 0 then 0 else v_pos.avg_price end;
  end if;

  update public.portfolio_positions
  set quantity = v_new_qty, avg_price = v_new_avg
  where id = p_position_id;

  insert into public.movements (
    user_id, date, amount, type, subcategory, description,
    position_id, quantity, side, unit_price
  ) values (
    auth.uid(), p_date, v_amount, 'invest',
    case when p_side = 'buy' then 'Compra' else 'Venta' end,
    coalesce(p_description, ''), p_position_id, p_quantity, p_side, p_unit_price
  )
  returning * into v_movement;

  return v_movement;
end;
$$;

grant execute on function public.record_portfolio_trade to authenticated;

-- ============================================================
-- 4. Función: importar datos legacy de localStorage (una sola vez por cuenta)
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
