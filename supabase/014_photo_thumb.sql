-- Poloha miniatúry skupiny: fotka sa ukladá ako obálka 16:10 a štvorcová miniatúra v zozname skupín je jej výrez.
-- photo_thumb hovorí, kde v obálke ten štvorec leží: 0 = úplne vľavo, 50 = v strede, 100 = úplne vpravo.
-- Bez hodnoty je miniatúra v strede ako doteraz. Appka funguje aj bez tejto migrácie: miniatúra je potom vždy zo stredu
-- a uloženie polohy sa preskočí (fotka sa uloží normálne).
alter table public.groups add column if not exists photo_thumb smallint check (photo_thumb between 0 and 100);

-- ako v 007; s novou fotkou sa poloha miniatúry vynuluje, aby po výmene fotky (aj zo staršej verzie appky)
-- neostal výrez z predchádzajúcej
create or replace function public.update_group(p_token text, p_name text, p_currency text, p_photo text) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  update public.groups
  set name = trim(p_name), photo = p_photo,
      photo_thumb = case when photo is distinct from p_photo then null else photo_thumb end
  where id = gid;
end $$;

create or replace function public.set_group_photo_thumb(p_token text, p_thumb integer) returns void
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token);
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  update public.groups set photo_thumb = p_thumb where id = gid;
end $$;
revoke all on function public.set_group_photo_thumb(text, integer) from public;
grant execute on function public.set_group_photo_thumb(text, integer) to anon, authenticated;

-- ako v 012, navyše photoThumb
create or replace function public.get_group(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.groups;
begin
  select * into g from public.groups where token = p_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'currency', g.currency, 'photo', g.photo, 'photoThumb', g.photo_thumb,
                                'archived', g.archived, 'color', g.color, 'categories', g.categories,
                                'isOwner', g.owner_id is not null and g.owner_id = auth.uid(), 'createdAt', g.created_at, 'version', g.version),
    'members', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'iban', m.iban,
                                                             'ibanChangedAt', m.iban_changed_at, 'ibanChangedBy', m.iban_changed_by)
                                          order by m.created_at, m.id) from public.members m where m.group_id = g.id), '[]'),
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
