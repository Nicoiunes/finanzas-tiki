-- Rollback opcional: saca del proyecto Supabase ya creado todo lo que se había
-- agregado para el portafolio de inversiones (feature descartada). Es seguro
-- de correr aunque nunca hayas usado esa función — no toca goals/incomes/user_settings,
-- y en movements solo borra columnas que hoy están vacías salvo en las operaciones
-- de prueba de portafolio que hiciste.
--
-- Correr una sola vez en el SQL Editor de tu proyecto.

drop function if exists public.record_portfolio_trade(uuid, text, numeric, numeric, date, text);

alter table public.movements drop constraint if exists movements_portfolio_fields_consistent;
alter table public.movements drop column if exists position_id;
alter table public.movements drop column if exists quantity;
alter table public.movements drop column if exists side;
alter table public.movements drop column if exists unit_price;

drop table if exists public.portfolio_positions;
