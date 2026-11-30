-- Výbery hotovosti v cudzej mene (z bankomatu alebo zmenárne). Ukladajú sa ako transakcia typu 'withdrawal':
-- platiteľ aj podiel je ten istý člen s rovnakou sumou, takže zostatky sa nemenia. amount = koľko odišlo z účtu
-- v mene skupiny, original_amount = hotovosť v ruke, exchange_rate = skutočný kurz vrátane poplatku.
-- Poplatok bankomatu (payers[0].fee) a príznak „platené z hotovosti“ (payers[].cash) sú v jsonb, stĺpce netreba.
alter table public.transactions drop constraint if exists transactions_type_check;
alter table public.transactions add constraint transactions_type_check
  check (type in ('expense', 'transfer', 'withdrawal')) not valid;
