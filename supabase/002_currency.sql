-- Výdavky v cudzej mene: ukladá sa pôvodná suma, mena a použitý kurz (suma v eurách ostáva v `amount`).
alter table public.transactions
  add column original_amount integer check (original_amount > 0),
  add column original_currency text,
  add column exchange_rate numeric(18, 8) check (exchange_rate > 0);

create or replace function public.get_group(p_token text) returns jsonb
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
        'amount', t.amount, 'originalAmount', t.original_amount, 'originalCurrency', t.original_currency, 'exchangeRate', t.exchange_rate,
        'payers', t.payers, 'splitMode', t.split_mode, 'shares', t.shares,
        'createdBy', t.created_by, 'updatedBy', t.updated_by, 'createdAt', t.created_at, 'updatedAt', t.updated_at)
        order by t.date desc, t.created_at desc) from public.transactions t where t.group_id = g.id), '[]'));
end $$;

create or replace function public.save_transaction(p_token text, p_tx jsonb, p_author uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare gid uuid := public.group_id_by_token(p_token); tid uuid := (p_tx ->> 'id')::uuid;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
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
  where public.transactions.group_id = gid;
  return tid;
end $$;

-- zmazanie testovacej skupiny z overovania schémy
delete from public.groups where name = 'test';
