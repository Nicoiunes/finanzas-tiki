-- Permite elegir cualquier porcentaje de inversión (0% a 100%) en vez de 25%–30%.
-- Correr una sola vez en Supabase: Project → SQL Editor → pegar todo → Run.

alter table public.user_settings drop constraint if exists user_settings_invest_percent_check;
alter table public.user_settings
  add constraint user_settings_invest_percent_check check (invest_percent between 0 and 100);
