-- Správca (prihlásenie), archivácia, nový odkaz, história zmien.

create table public.events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  tx_id uuid,
  action text not null check (action in ('created', 'updated', 'deleted', 'member_added', 'member_removed')),
  author uuid, -- člen, ktorý zmenu urobil (bez väzby, člena možno neskôr odstrániť)
  before jsonb,
  after jsonb,
  at timestamptz not null default now()
);
create index on public.events (group_id, at desc);
alter table public.events enable row level security;

create function public.tx_snapshot(t public.transactions) returns jsonb
language sql immutable set search_path = public as $$
  select jsonb_build_object('title', t.title, 'type', t.type, 'category', t.category, 'date', t.date, 'amount', t.amount,
                            'note', t.note, 'originalAmount', t.original_amount, 'originalCurrency', t.original_currency);
$$;
revoke all on function public.tx_snapshot(public.transactions) from public, anon, authenticated;

create or replace function public.get_group(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.groups;
begin
  select * into g from public.groups where token = p_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'currency', g.currency, 'photo', g.photo, 'archived', g.archived,
                                'isOwner', g.owner_id is not null and g.owner_id = auth.uid(), 'createdAt', g.created_at),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name) order by m.created_at, m.id) from public.members m where m.group_id = g.id), '[]'),
    'transactions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'type', t.type, 'category', t.category, 'title', t.title, 'note', t.note, 'date', t.date,
        'amount', t.amount, 'originalAmount', t.original_amount, 'originalCurrency', t.original_currency, 'exchangeRate', t.exchange_rate,
        'payers', t.payers, 'splitMode', t.split_mode, 'shares', t.shares,
        'createdBy', t.created_by, 'updatedBy', t.updated_by, 'createdAt', t.created_at, 'updatedAt', t.updated_at)
        order by t.date desc, t.created_at desc) from public.transactions t where t.group_id = g.id), '[]'),
    'events', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'txId', e.tx_id, 'action', e.action, 'author', e.author, 'before', e.before, 'after', e.after, 'at', e.at)
        order by e.at desc) from (select * from public.events where group_id = g.id order by at desc limit 300) e), '[]'));
end $$;

-- zakladať skupiny môže len prihlásený správca
create or replace function public.create_group(p_name text, p_currency text, p_photo text, p_members jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'nutné prihlásenie'; end if;
  insert into public.groups (name, currency, photo, owner_id)
  values (trim(p_name), coalesce(p_currency, 'EUR'), p_photo, auth.uid())
  returning * into g;
  insert into public.members (id, group_id, name)
  select (m ->> 'id')::uuid, g.id, trim(m ->> 'name') from jsonb_array_elements(p_members) m;
  return jsonb_build_object('id', g.id, 'token', g.token);
end $$;

-- opakované volania (opakovanie po výpadku siete) nesmú zlyhať ani zdvojiť zmenu
create or replace function public.add_member(p_token text, p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  insert into public.members (id, group_id, name) values (p_id, gid, trim(p_name)) on conflict (id) do nothing;
  if found then
    insert into public.events (group_id, action, after) values (gid, 'member_added', jsonb_build_object('name', trim(p_name), 'memberId', p_id));
  end if;
end $$;

create or replace function public.remove_member(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token); mname text;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  if exists (
    select 1 from public.transactions t
    where t.group_id = gid and (t.payers::text like '%' || p_id::text || '%' or t.shares::text like '%' || p_id::text || '%')
  ) then raise exception 'člen má transakcie'; end if;
  delete from public.members where id = p_id and group_id = gid returning name into mname;
  if found then
    insert into public.events (group_id, action, before) values (gid, 'member_removed', jsonb_build_object('name', mname, 'memberId', p_id));
  end if;
end $$;

create or replace function public.save_transaction(p_token text, p_tx jsonb, p_author uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  gid uuid := public.group_id_by_token(p_token);
  tid uuid := (p_tx ->> 'id')::uuid;
  old public.transactions;
  cur public.transactions;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  select * into old from public.transactions where id = tid and group_id = gid;
  insert into public.transactions (id, group_id, type, category, title, note, date, amount, original_amount, original_currency, exchange_rate,
                                   payers, split_mode, shares, created_by, updated_by)
  values (tid, gid, p_tx ->> 'type', p_tx ->> 'category', p_tx ->> 'title', nullif(p_tx ->> 'note', ''), (p_tx ->> 'date')::date,
          (p_tx ->> 'amount')::int, (p_tx ->> 'originalAmount')::int, p_tx ->> 'originalCurrency', (p_tx ->> 'exchangeRate')::numeric,
          p_tx -> 'payers', p_tx ->> 'splitMode', p_tx -> 'shares', p_author, p_author)
  on conflict (id) do update set
    type = excluded.type, category = excluded.category, title = excluded.title, note = excluded.note, date = excluded.date,
    amount = excluded.amount, original_amount = excluded.original_amount, original_currency = excluded.original_currency,
    exchange_rate = excluded.exchange_rate, payers = excluded.payers, split_mode = excluded.split_mode, shares = excluded.shares,
    updated_by = p_author, updated_at = now()
  where public.transactions.group_id = gid
  returning * into cur;
  if cur.id is not null and (old.id is null or public.tx_snapshot(old) is distinct from public.tx_snapshot(cur)
                             or old.payers is distinct from cur.payers or old.shares is distinct from cur.shares) then
    insert into public.events (group_id, tx_id, action, author, before, after)
    values (gid, tid, case when old.id is null then 'created' else 'updated' end, p_author,
            case when old.id is null then null else public.tx_snapshot(old) end, public.tx_snapshot(cur));
  end if;
  return tid;
end $$;

create or replace function public.delete_transaction(p_token text, p_id uuid, p_author uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token); old public.transactions;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  delete from public.transactions where id = p_id and group_id = gid returning * into old;
  if old.id is not null then
    insert into public.events (group_id, tx_id, action, author, before) values (gid, p_id, 'deleted', p_author, public.tx_snapshot(old));
  end if;
end $$;
drop function public.delete_transaction(text, uuid);

-- funkcie správcu: len prihlásený vlastník skupiny
create function public.list_my_groups() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'token', token) order by created_at), '[]')
  from public.groups where owner_id = auth.uid() and auth.uid() is not null;
$$;

create function public.regenerate_token(p_group_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare t text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
begin
  update public.groups set token = t where id = p_group_id and owner_id = auth.uid() and auth.uid() is not null;
  if not found then raise exception 'len správca'; end if;
  return t;
end $$;

create function public.set_archived(p_group_id uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.groups set archived = p_archived where id = p_group_id and owner_id = auth.uid() and auth.uid() is not null;
  if not found then raise exception 'len správca'; end if;
end $$;

create function public.delete_group(p_group_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.groups where id = p_group_id and owner_id = auth.uid() and auth.uid() is not null;
  if not found then raise exception 'len správca'; end if;
end $$;

revoke all on function public.list_my_groups(), public.regenerate_token(uuid), public.set_archived(uuid, boolean), public.delete_group(uuid)
  from public, anon;
grant execute on function public.list_my_groups(), public.regenerate_token(uuid), public.set_archived(uuid, boolean), public.delete_group(uuid)
  to authenticated;
grant execute on function public.delete_transaction(text, uuid, uuid) to anon, authenticated;

delete from public.groups where name = 'verify';
