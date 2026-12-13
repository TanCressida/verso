-- Plafond d'appels IA par jour et par fonction pour Verso. Aucune donnée de lecture n'est stockée ici.
create table if not exists public.verso_ai_usage (
  day date not null,
  fn text not null,
  n integer not null default 0,
  primary key (day, fn)
);
alter table public.verso_ai_usage enable row level security;
-- Aucune politique : seul le rôle de service (Edge Functions) y accède.

create or replace function public.verso_ai_bump(p_day date, p_fn text, p_cap integer)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare v integer;
begin
  insert into public.verso_ai_usage(day, fn, n) values (p_day, p_fn, 1)
  on conflict (day, fn) do update set n = public.verso_ai_usage.n + 1
  returning n into v;
  if v > p_cap then
    update public.verso_ai_usage set n = n - 1 where day = p_day and fn = p_fn;
    return -1;
  end if;
  return v;
end $$;
revoke all on function public.verso_ai_bump(date, text, integer) from public, anon, authenticated;
