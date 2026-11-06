-- Kwit: schéma databázy. Tabuľky sú zamknuté (RLS bez politík), všetko ide cez funkcie,
-- ktoré overia tajný odkaz skupiny (token). Spúšťa sa v Supabase SQL editore.

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  owner_id uuid references auth.users (id) on delete set null, -- správca; vyplní sa po pridaní prihlásenia
  name text not null check (length(trim(name)) > 0),
  currency text not null default 'EUR',
  photo text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  type text not null check (type in ('expense', 'transfer')),
  category text check (category in ('flights', 'lodging', 'transport', 'food', 'attractions', 'drinks', 'other')),
  title text not null,
  note text,
  date date not null,
  amount integer not null check (amount > 0), -- v centoch
  payers jsonb not null,
  split_mode text not null check (split_mode in ('equal', 'exact', 'percent', 'weight')),
  shares jsonb not null,
  created_by uuid references public.members (id) on delete set null,
  updated_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index on public.members (group_id);
create index on public.transactions (group_id, date desc);

alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.transactions enable row level security;
-- žiadne politiky: priamy prístup cez Data API je zakázaný

-- pomocná funkcia: id skupiny podľa odkazu
create function public.group_id_by_token(p_token text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.groups where token = p_token and not archived;
$$;

create function public.create_group(p_name text, p_currency text, p_photo text, p_members jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  insert into public.groups (name, currency, photo, owner_id)
  values (trim(p_name), coalesce(p_currency, 'EUR'), p_photo, auth.uid())
  returning * into g;
  insert into public.members (id, group_id, name)
  select (m ->> 'id')::uuid, g.id, trim(m ->> 'name') from jsonb_array_elements(p_members) m;
  return jsonb_build_object('id', g.id, 'token', g.token);
end $$;

create function public.get_group(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.groups;
begin
  select * into g from public.groups where token = p_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'currency', g.currency, 'photo', g.photo, 'archived', g.archived),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name) order by m.created_at, m.id) from public.members m where m.group_id = g.id), '[]'),
    'transactions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'type', t.type, 'category', t.category, 'title', t.title, 'note', t.note, 'date', t.date,
        'amount', t.amount, 'payers', t.payers, 'splitMode', t.split_mode, 'shares', t.shares,
        'createdBy', t.created_by, 'updatedBy', t.updated_by, 'createdAt', t.created_at, 'updatedAt', t.updated_at)
        order by t.date desc, t.created_at desc) from public.transactions t where t.group_id = g.id), '[]'));
end $$;

create function public.update_group(p_token text, p_name text, p_currency text, p_photo text) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  update public.groups set name = trim(p_name), currency = coalesce(p_currency, currency), photo = p_photo where id = gid;
end $$;

create function public.add_member(p_token text, p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  insert into public.members (id, group_id, name) values (p_id, gid, trim(p_name));
end $$;

-- člena nemožno odstrániť, ak je v nejakej transakcii
create function public.remove_member(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  if exists (
    select 1 from public.transactions t
    where t.group_id = gid and (t.payers::text like '%' || p_id::text || '%' or t.shares::text like '%' || p_id::text || '%')
  ) then raise exception 'člen má transakcie'; end if;
  delete from public.members where id = p_id and group_id = gid;
end $$;

create function public.save_transaction(p_token text, p_tx jsonb, p_author uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token); tid uuid := (p_tx ->> 'id')::uuid;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  insert into public.transactions (id, group_id, type, category, title, note, date, amount, payers, split_mode, shares, created_by, updated_by)
  values (tid, gid, p_tx ->> 'type', p_tx ->> 'category', p_tx ->> 'title', nullif(p_tx ->> 'note', ''), (p_tx ->> 'date')::date,
          (p_tx ->> 'amount')::int, p_tx -> 'payers', p_tx ->> 'splitMode', p_tx -> 'shares', p_author, p_author)
  on conflict (id) do update set
    type = excluded.type, category = excluded.category, title = excluded.title, note = excluded.note, date = excluded.date,
    amount = excluded.amount, payers = excluded.payers, split_mode = excluded.split_mode, shares = excluded.shares,
    updated_by = p_author, updated_at = now()
  where public.transactions.group_id = gid;
  return tid;
end $$;

create function public.delete_transaction(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  delete from public.transactions where id = p_id and group_id = gid;
end $$;

-- funkcie smie volať aj anonymný používateľ (odkaz je jediné oprávnenie)
revoke all on function public.group_id_by_token(text) from public, anon, authenticated;
grant execute on function
  public.create_group(text, text, text, jsonb), public.get_group(text), public.update_group(text, text, text, text),
  public.add_member(text, uuid, text), public.remove_member(text, uuid),
  public.save_transaction(text, jsonb, uuid), public.delete_transaction(text, uuid)
to anon, authenticated;
