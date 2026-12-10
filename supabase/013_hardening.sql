-- Spevnenie po bezpečnostnom audite (2026-12-10). Nič sa nemaže a appka sa nemení:
--  * autor zmeny (p_author) sa berie len vtedy, keď je členom tej istej skupiny (inak null), ako pri IBAN v 012;
--  * limity veľkosti fotky skupiny a rozdelenia výdavku, aby niekto s odkazom nenafúkol databázu;
--  * anonymný používateľ už nevolá funkcie, ktoré beztak vyžadujú prihlásenie;
--  * indexy na cudzie kľúče, ktoré hlásil Supabase advisor.
--
-- Pred spustením over, či sú v produkcii funkcie z 010_invites.sql (prenos skupín medzi zariadeniami).
-- Advisor ich medzi funkciami volateľnými bez prihlásenia nevidel, hoci by tam mali byť:
--   select proname from pg_proc where pronamespace = 'public'::regnamespace and proname in ('redeem_transfer', 'create_transfer');
-- Ak dopyt vráti menej ako dva riadky, najprv spusti 010_invites.sql.
--
-- Over aj, že dnešné dáta sa zmestia do nových limitov (limit sa kontroluje pri každej úprave riadku, aj keď
-- skupinu len zdvihne verzia z 007). Všetky tri čísla musia byť pod limitmi nižšie (1 000 000 a 20 000):
--   select (select max(char_length(photo)) from public.groups) as photo,
--          (select max(length(payers::text)) from public.transactions) as payers,
--          (select max(length(shares::text)) from public.transactions) as shares;

-- autor: id člena tejto skupiny, inak null (cudzie alebo vymyslené id sa do histórie nedostane)
create or replace function public.save_transaction(p_token text, p_tx jsonb, p_author uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  gid uuid := public.group_id_by_token(p_token);
  tid uuid := (p_tx ->> 'id')::uuid;
  author uuid;
  old public.transactions;
  cur public.transactions;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  author := (select id from public.members where id = p_author and group_id = gid);
  select * into old from public.transactions where id = tid and group_id = gid;
  insert into public.transactions (id, group_id, type, category, title, note, date, amount, original_amount, original_currency, exchange_rate,
                                   payers, split_mode, shares, created_by, updated_by)
  values (tid, gid, p_tx ->> 'type', p_tx ->> 'category', p_tx ->> 'title', nullif(p_tx ->> 'note', ''), (p_tx ->> 'date')::date,
          (p_tx ->> 'amount')::int, (p_tx ->> 'originalAmount')::int, p_tx ->> 'originalCurrency', (p_tx ->> 'exchangeRate')::numeric,
          p_tx -> 'payers', p_tx ->> 'splitMode', p_tx -> 'shares', author, author)
  on conflict (id) do update set
    type = excluded.type, category = excluded.category, title = excluded.title, note = excluded.note, date = excluded.date,
    amount = excluded.amount, original_amount = excluded.original_amount, original_currency = excluded.original_currency,
    exchange_rate = excluded.exchange_rate, payers = excluded.payers, split_mode = excluded.split_mode, shares = excluded.shares,
    updated_by = author, updated_at = now()
  where public.transactions.group_id = gid
  returning * into cur;
  if cur.id is not null and (old.id is null or public.tx_snapshot(old) is distinct from public.tx_snapshot(cur)
                             or old.payers is distinct from cur.payers or old.shares is distinct from cur.shares) then
    insert into public.events (group_id, tx_id, action, author, before, after)
    values (gid, tid, case when old.id is null then 'created' else 'updated' end, author,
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
    insert into public.events (group_id, tx_id, action, author, before)
    values (gid, p_id, 'deleted', (select id from public.members where id = p_author and group_id = gid), public.tx_snapshot(old));
  end if;
end $$;

-- ako v 009, len autor do histórie prejde rovnakou kontrolou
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
    values (p_group_id, 'categories_updated', (select id from public.members where id = p_author and group_id = p_group_id),
            jsonb_build_object('categories', old),
            jsonb_build_object('categories', p_categories, 'moved', moved));
  end if;
end $$;

-- Limity veľkosti. NOT VALID: platí pre nové a upravené riadky, existujúce dáta sa nekontrolujú.
-- Fotka je JPEG data URL so šírkou max. 800 px (src/lib/photo.ts), bežne do 200 000 znakov; 1 000 000 je so zásobou
-- a stále nepustí fotku s veľkosťou niekoľkých MB.
alter table public.groups drop constraint if exists groups_photo_len;
alter table public.groups add constraint groups_photo_len check (photo is null or char_length(photo) <= 1000000) not valid;
-- platitelia a podiely: najviac 50 členov po pár desiatok znakov
alter table public.transactions drop constraint if exists transactions_payers_len;
alter table public.transactions add constraint transactions_payers_len check (length(payers::text) <= 20000) not valid;
alter table public.transactions drop constraint if exists transactions_shares_len;
alter table public.transactions add constraint transactions_shares_len check (length(shares::text) <= 20000) not valid;

-- Zakladať skupiny môže len prihlásený správca (funkcia to od 003 kontroluje), anonym ju volať nepotrebuje.
-- PUBLIC treba odobrať tiež, inak by ju anon zdedil cez predvolené právo každej funkcie.
revoke all on function public.create_group(text, text, text, jsonb) from public, anon;
grant execute on function public.create_group(text, text, text, jsonb) to authenticated;

-- rls_auto_enable() nie je v repe (vytvorila ju Supabase konzola, zapína RLS na nových tabuľkách cez event trigger).
-- Event trigger ju spúšťa aj bez práva EXECUTE, cez API ju nikto volať nemá.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

-- indexy na cudzie kľúče (rýchlejšie mazanie členov a používateľov)
create index if not exists groups_owner_id_idx on public.groups (owner_id);
create index if not exists members_iban_changed_by_idx on public.members (iban_changed_by);
create index if not exists transactions_created_by_idx on public.transactions (created_by);
create index if not exists transactions_updated_by_idx on public.transactions (updated_by);
