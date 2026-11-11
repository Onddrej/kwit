-- Verzia skupiny: appka sa jedným malým dopytom opýta, či sa niečo zmenilo, a celú skupinu
-- (transakcie, fotku, históriu) sťahuje len vtedy, keď sa verzia líši od tej, ktorú už má.
-- Appka funguje aj bez tejto migrácie (sťahuje potom celé skupiny ako doteraz), ale s ňou prenáša zlomok dát.
alter table public.groups add column if not exists version bigint not null default 1;

-- zmena členov alebo transakcií zvýši verziu ich skupiny
create or replace function public.bump_group_version() returns trigger
language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if tg_op = 'DELETE' then gid := old.group_id; else gid := new.group_id; end if;
  update public.groups set version = version + 1 where id = gid;
  return null;
end $$;

-- zmena samotnej skupiny (názov, fotka, farba, archivácia, odkaz) zvýši jej verziu
create or replace function public.bump_own_version() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.version = old.version then new.version := old.version + 1; end if;
  return new;
end $$;

revoke all on function public.bump_group_version(), public.bump_own_version() from public, anon, authenticated;

drop trigger if exists members_bump_version on public.members;
create trigger members_bump_version after insert or update or delete on public.members
  for each row execute function public.bump_group_version();
drop trigger if exists transactions_bump_version on public.transactions;
create trigger transactions_bump_version after insert or update or delete on public.transactions
  for each row execute function public.bump_group_version();
drop trigger if exists groups_bump_version on public.groups;
create trigger groups_bump_version before update on public.groups
  for each row execute function public.bump_own_version();

-- verzie skupín podľa odkazov; odkaz, ktorý neplatí, vo výsledku chýba
create or replace function public.get_versions(p_tokens text[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(token, version), '{}'::jsonb) from public.groups where token = any (p_tokens[1:200]);
$$;
grant execute on function public.get_versions(text[]) to anon, authenticated;

create or replace function public.get_group(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.groups;
begin
  select * into g from public.groups where token = p_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'currency', g.currency, 'photo', g.photo, 'archived', g.archived, 'color', g.color,
                                'isOwner', g.owner_id is not null and g.owner_id = auth.uid(), 'createdAt', g.created_at, 'version', g.version),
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

-- Mena skupiny sa volí pri založení a potom sa už nemení (parameter p_currency ostáva kvôli starším verziám appky).
create or replace function public.update_group(p_token text, p_name text, p_currency text, p_photo text) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  update public.groups set name = trim(p_name), photo = p_photo where id = gid;
end $$;

alter table public.groups drop constraint if exists groups_currency_code;
alter table public.groups add constraint groups_currency_code check (currency ~ '^[A-Z]{3}$') not valid;
