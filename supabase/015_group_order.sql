-- Vlastné poradie skupín na domovskej obrazovke, spoločné pre všetky zariadenia prihlásené do jedného účtu.
-- Spusti raz v SQL editore. Dá sa spustiť aj opakovane. Bez nej si poradie pamätá len zariadenie.

create table if not exists public.group_orders (
  user_id uuid primary key references auth.users (id) on delete cascade,
  group_ids uuid[] not null check (cardinality(group_ids) <= 500),
  updated_at timestamptz not null default now()
);
-- bez politík: prístup je len cez funkcie nižšie
alter table public.group_orders enable row level security;
revoke all on table public.group_orders from public, anon, authenticated;

-- Poradie prihláseného používateľa, alebo null, ak si ho ešte nenastavil.
create or replace function public.get_group_order()
returns uuid[] language sql stable security definer set search_path = '' as $$
  select group_ids from public.group_orders where user_id = auth.uid();
$$;

create or replace function public.set_group_order(p_ids uuid[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'nutné prihlásenie'; end if;
  insert into public.group_orders (user_id, group_ids) values (auth.uid(), coalesce(p_ids, '{}'))
  on conflict (user_id) do update set group_ids = excluded.group_ids, updated_at = now();
end $$;

revoke all on function public.get_group_order() from public, anon;
revoke all on function public.set_group_order(uuid[]) from public, anon;
grant execute on function public.get_group_order() to authenticated;
grant execute on function public.set_group_order(uuid[]) to authenticated;
