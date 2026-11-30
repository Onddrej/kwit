-- IBAN člena na prijímanie platieb pri vyrovnaní. Mení ho ktokoľvek s odkazom skupiny (ako meno),
-- každá zmena sa zapíše do histórie (member_iban_changed) a appka 7 dní po zmene upozorní pri platbe.
alter table public.members add column if not exists iban text;
alter table public.members add column if not exists iban_changed_at timestamptz;
alter table public.members add column if not exists iban_changed_by uuid references public.members (id) on delete set null;
alter table public.members drop constraint if exists members_iban_shape;
alter table public.members add constraint members_iban_shape check (iban is null or iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$');

alter table public.events drop constraint if exists events_action_check;
alter table public.events add constraint events_action_check
  check (action in ('created', 'updated', 'deleted', 'member_added', 'member_removed', 'member_renamed', 'categories_updated', 'member_iban_changed'));

create or replace function public.set_member_iban(p_token text, p_id uuid, p_iban text, p_author uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  gid uuid := public.group_id_by_token(p_token);
  new_iban text := nullif(upper(regexp_replace(coalesce(p_iban, ''), '\s+', '', 'g')), '');
  m public.members;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  select * into m from public.members where id = p_id and group_id = gid for update;
  if not found then raise exception 'člen neexistuje'; end if;
  if m.iban is not distinct from new_iban then return; end if;
  update public.members set iban = new_iban, iban_changed_at = now(),
    iban_changed_by = (select id from public.members where id = p_author and group_id = gid)
  where id = p_id and group_id = gid;
  insert into public.events (group_id, action, author, before, after)
  values (gid, 'member_iban_changed', (select id from public.members where id = p_author and group_id = gid),
          jsonb_build_object('name', m.name, 'memberId', p_id, 'iban', m.iban),
          jsonb_build_object('name', m.name, 'memberId', p_id, 'iban', new_iban));
end $$;

grant execute on function public.set_member_iban(text, uuid, text, uuid) to anon, authenticated;

-- ako v 009, len členovia vracajú aj IBAN
create or replace function public.get_group(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g public.groups;
begin
  select * into g from public.groups where token = p_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'group', jsonb_build_object('id', g.id, 'name', g.name, 'currency', g.currency, 'photo', g.photo, 'archived', g.archived, 'color', g.color,
                                'categories', g.categories,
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
