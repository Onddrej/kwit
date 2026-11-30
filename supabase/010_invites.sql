-- Prenos skupín medzi zariadeniami: v prehliadači sa vytvorí jeden krátky kód (8 znakov) pre všetky skupiny,
-- ktorý platí 15 minút a dá sa použiť raz (napr. v nainštalovanej appke na iPhone, ktorá má vlastné úložisko).
-- Hádanie kódov brzdí limit neúspešných pokusov podľa IP adresy.

-- abeceda bez ľahko zameniteľných znakov (0/O, 1/I/L)
create or replace function public.new_short_code() returns text
language plpgsql volatile set search_path = public as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  b bytea;
  c text;
begin
  loop
    -- náhodné bajty z dvoch UUID v4 (bez bajtov s pevnými bitmi verzie a variantu)
    b := substring(uuid_send(gen_random_uuid()) from 1 for 6) || substring(uuid_send(gen_random_uuid()) from 10 for 2);
    c := '';
    for i in 0..7 loop
      c := c || substr(alphabet, get_byte(b, i) % length(alphabet) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.device_transfers where code = c);
  end loop;
  return c;
end $$;

create table if not exists public.device_transfers (
  code text primary key,
  tokens text[] not null,
  expires_at timestamptz not null
);
alter table public.device_transfers enable row level security;

create table if not exists public.code_attempts (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists code_attempts_key_at on public.code_attempts (key, at);
alter table public.code_attempts enable row level security;

-- IP adresa volajúceho (PostgREST odovzdá hlavičky požiadavky; cf-connecting-ip nastavuje Cloudflare pred Supabase
-- a klient ho nevie podvrhnúť, x-forwarded-for je len záloha)
create or replace function public.client_key() returns text
language sql stable set search_path = public as $$
  with h as (select coalesce(current_setting('request.headers', true), '{}')::json as j)
  select coalesce(
    nullif(trim(h.j ->> 'cf-connecting-ip'), ''),
    nullif(trim(split_part(coalesce(h.j ->> 'x-forwarded-for', ''), ',', 1)), ''),
    'unknown') from h;
$$;

-- vyhodí chybu, ak z tejto adresy prišlo za posledných 15 minút priveľa pokusov daného druhu
create or replace function public.check_attempts(p_kind text, p_max int) returns text
language plpgsql set search_path = public as $$
declare k text := p_kind || ':' || public.client_key();
begin
  delete from public.code_attempts where at < now() - interval '1 day';
  if (select count(*) from public.code_attempts where key = k and at > now() - interval '15 minutes') >= p_max then
    raise exception 'priveľa pokusov';
  end if;
  return k;
end $$;

revoke all on function public.new_short_code(), public.client_key(), public.check_attempts(text, int)
  from public, anon, authenticated;

/*
 * Prenosový kód → odkazy (tokeny) skupín. Neplatný kód vráti null a započíta sa ako neúspešný pokus
 * (chyba by zápis pokusu vrátila späť). Kód sa po použití zmaže.
 */
create or replace function public.redeem_transfer(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k text := public.check_attempts('redeem', 10);
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  toks text[];
begin
  delete from public.device_transfers where expires_at < now();
  if length(c) = 8 then
    delete from public.device_transfers where code = c returning tokens into toks;
    if toks is not null then
      -- len skupiny, ktoré medzitým nezmizli ani nedostali nový odkaz
      return coalesce((select jsonb_agg(g.token) from public.groups g where g.token = any (toks)), '[]'::jsonb);
    end if;
  end if;
  insert into public.code_attempts (key) values (k);
  return null;
end $$;

-- Vytvorí prenosový kód pre skupiny tohto zariadenia (platí 15 minút, jedno použitie).
create or replace function public.create_transfer(p_tokens text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  k text := public.check_attempts('transfer', 20);
  toks text[];
  c text;
  exp timestamptz := now() + interval '15 minutes';
begin
  select array_agg(token) into toks from public.groups where token = any (p_tokens[1:200]);
  if toks is null then raise exception 'žiadne skupiny'; end if;
  insert into public.code_attempts (key) values (k);
  delete from public.device_transfers where expires_at < now();
  c := public.new_short_code();
  insert into public.device_transfers (code, tokens, expires_at) values (c, toks, exp);
  return jsonb_build_object('code', c, 'expiresAt', exp);
end $$;

revoke all on function public.redeem_transfer(text), public.create_transfer(text[]) from public;
grant execute on function public.redeem_transfer(text), public.create_transfer(text[]) to anon, authenticated;
