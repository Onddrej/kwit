-- Premenovanie člena. Nič sa nemaže: pribudne jedna funkcia a jeden typ udalosti v histórii.
-- Transakcie odkazujú na člena cez id, takže nové meno sa ukáže aj pri starých výdavkoch.
alter table public.events drop constraint if exists events_action_check;
alter table public.events add constraint events_action_check
  check (action in ('created', 'updated', 'deleted', 'member_added', 'member_removed', 'member_renamed'));

create or replace function public.rename_member(p_token text, p_id uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
declare
  gid uuid := public.group_id_by_token(p_token);
  new_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  old_name text;
begin
  if gid is null then raise exception 'neplatný odkaz'; end if;
  if new_name = '' then raise exception 'meno je prázdne'; end if;
  select name into old_name from public.members where id = p_id and group_id = gid for update;
  if not found then raise exception 'člen neexistuje'; end if;
  if old_name = new_name then return; end if;
  if exists (select 1 from public.members where group_id = gid and id <> p_id and lower(name) = lower(new_name)) then
    raise exception 'meno už existuje';
  end if;
  update public.members set name = new_name where id = p_id and group_id = gid;
  insert into public.events (group_id, action, before, after)
  values (gid, 'member_renamed', jsonb_build_object('name', old_name, 'memberId', p_id), jsonb_build_object('name', new_name, 'memberId', p_id));
end $$;

grant execute on function public.rename_member(text, uuid, text) to anon, authenticated;
