-- Limity dĺžky textov (rovnaké ako v appke, src/lib/limits.ts).
-- NOT VALID: platí pre nové a upravené riadky, existujúce dáta sa nekontrolujú.
alter table public.groups add constraint groups_name_len check (char_length(name) <= 60) not valid;
alter table public.members add constraint members_name_len check (char_length(name) <= 40) not valid;
alter table public.transactions add constraint transactions_title_len check (char_length(title) <= 80) not valid;
alter table public.transactions add constraint transactions_note_len check (note is null or char_length(note) <= 200) not valid;
alter table public.transactions add constraint transactions_amount_max check (amount <= 100000000) not valid;
