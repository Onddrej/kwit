-- Vlastné kategórie výdavkov po skupinách. Mení ich len správca (prihlásený vlastník skupiny).
-- groups.categories = null znamená predvolenú sadu 7 kategórií (ako doteraz); inak je to celé pole v poradí,
-- v akom sa zobrazuje: [{ "id", "label", "icon", "color", "hidden"? }]. Predvolené id (flights … other) ostávajú,
-- takže existujúce výdavky netreba migrovať. Vlastné majú id "c_" + náhodný reťazec.
alter table public.groups add column if not exists categories jsonb;
alter table public.groups drop constraint if exists groups_categories_shape;
alter table public.groups add constraint groups_categories_shape
  check (categories is null or (jsonb_typeof(categories) = 'array' and jsonb_array_length(categories) between 7 and 16)) not valid;

-- kategória výdavku už nie je pevný zoznam
alter table public.transactions drop constraint if exists transactions_category_check;
alter table public.transactions add constraint transactions_category_check
  check (category is null or category ~ '^[a-z0-9_]{1,40}$') not valid;

alter table public.events drop constraint if exists events_action_check;
alter table public.events add constraint events_action_check
  check (action in ('created', 'updated', 'deleted', 'member_added', 'member_removed', 'member_renamed', 'categories_updated'));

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

/*
 * Uloží celý zoznam kategórií skupiny. `p_moved` sú id zmazaných vlastných kategórií, ktorých výdavky sa
 * presunú do „Iné“; zmazať kategóriu s výdavkami bez toho nejde. Predvolené kategórie zmazať nejde (len skryť)
 * a „Iné“ sa nedá skryť. Do histórie ide jeden záznam so stavom pred a po (a počtom presunutých výdavkov).
 */
create or replace function public.save_categories(p_group_id uuid, p_categories jsonb, p_moved jsonb, p_author uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  old jsonb;
  c jsonb;
  ids text[] := '{}';
  labels text[] := '{}';
  lbl text;
  gone text;
  moved_count int := 0;
  moved jsonb := '[]';
  builtin constant text[] := array['flights', 'lodging', 'transport', 'food', 'attractions', 'drinks', 'other'];
begin
  select categories into old from public.groups where id = p_group_id and owner_id = auth.uid() and auth.uid() is not null for update;
  if not found then raise exception 'len správca'; end if;
  if jsonb_typeof(p_categories) <> 'array' or jsonb_array_length(p_categories) not between 7 and 16 then
    raise exception 'neplatné kategórie';
  end if;
  for c in select * from jsonb_array_elements(p_categories) loop
    lbl := trim(regexp_replace(coalesce(c ->> 'label', ''), '\s+', ' ', 'g'));
    if coalesce(c ->> 'id', '') !~ '^[a-z0-9_]{1,40}$'
       or lbl = '' or char_length(lbl) > 20
       or coalesce(c ->> 'color', '') !~ '^#[0-9a-f]{6}$'
       or coalesce(c ->> 'icon', '') !~ '^[a-z0-9-]{1,40}$'
       or (c ? 'hidden' and jsonb_typeof(c -> 'hidden') <> 'boolean') then
      raise exception 'neplatná kategória';
    end if;
    if (c ->> 'id') = any (ids) then raise exception 'kategória je dvakrát'; end if;
    if lower(lbl) = any (labels) then raise exception 'názov kategórie už existuje'; end if;
    if (c ->> 'id') = 'other' and coalesce((c ->> 'hidden')::boolean, false) then raise exception 'Iné sa nedá skryť'; end if;
    ids := ids || (c ->> 'id');
    labels := labels || lower(lbl);
  end loop;
  if not builtin <@ ids then raise exception 'predvolené kategórie sa nedajú zmazať'; end if;

  -- zmazané kategórie: výdavky sa presunú do Iné, ale len ak to správca výslovne potvrdil
  for gone in
    select distinct t.category from public.transactions t
    where t.group_id = p_group_id and t.type = 'expense' and t.category is not null and t.category <> 'settlement'
      and not (t.category = any (ids))
      and old is not null and exists (select 1 from jsonb_array_elements(old) o where o ->> 'id' = t.category)
  loop
    if not (coalesce(p_moved, '[]'::jsonb) ? gone) then raise exception 'kategória má výdavky'; end if;
    update public.transactions set category = 'other' where group_id = p_group_id and type = 'expense' and category = gone;
    get diagnostics moved_count = row_count;
    moved := moved || jsonb_build_array(jsonb_build_object(
      'id', gone, 'count', moved_count,
      'label', (select o ->> 'label' from jsonb_array_elements(old) o where o ->> 'id' = gone limit 1)));
  end loop;

  update public.groups set categories = p_categories where id = p_group_id;
  if old is distinct from p_categories then
    insert into public.events (group_id, action, author, before, after)
    values (p_group_id, 'categories_updated', p_author,
            jsonb_build_object('categories', old),
            jsonb_build_object('categories', p_categories, 'moved', moved));
  end if;
end $$;

revoke all on function public.save_categories(uuid, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.save_categories(uuid, jsonb, jsonb, uuid) to authenticated;
