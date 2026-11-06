-- Prevody zaznamenané z navrhovaného vyrovnania majú kategóriu 'settlement'.
alter table public.transactions drop constraint if exists transactions_category_check;
alter table public.transactions add constraint transactions_category_check
  check (category in ('flights', 'lodging', 'transport', 'food', 'attractions', 'drinks', 'other', 'settlement'));
