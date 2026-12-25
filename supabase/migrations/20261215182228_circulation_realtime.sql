-- Only revision markers leave the database. Requests stay private.
create table public.library_updates (
 topic text primary key,
 revision uuid not null default gen_random_uuid()
);
alter table public.library_updates enable row level security;
revoke all on public.library_updates from public,anon,authenticated;
grant select on public.library_updates to anon,authenticated;
create policy catalog_signal on public.library_updates for select to anon,authenticated
 using (topic='catalog');
create policy reader_signal on public.library_updates for select to authenticated
 using (topic=(select auth.uid())::text or (topic='staff' and (select private.admin())));

create function private.library_changed() returns trigger language plpgsql security definer set search_path='' as $$
declare reader uuid;
begin
 if tg_table_name='books' then
  insert into public.library_updates(topic) values('catalog')
  on conflict(topic) do update set revision=excluded.revision;
  return null;
 end if;
 if tg_table_name='members' then
  reader:=new.profile_id;
 else
  select profile_id into reader from public.members where id=new.member_id;
 end if;
 insert into public.library_updates(topic) values('staff')
 on conflict(topic) do update set revision=excluded.revision;
 if reader is not null then
  insert into public.library_updates(topic) values(reader::text)
  on conflict(topic) do update set revision=excluded.revision;
 end if;
 return null;
end $$;
revoke all on function private.library_changed() from public,anon,authenticated;
create trigger catalog_changed after insert or update or delete on public.books
 for each statement execute function private.library_changed();
create constraint trigger request_changed after insert or update on private.requests
 deferrable initially deferred for each row execute function private.library_changed();
create constraint trigger loan_changed after insert or update on public.loans
 deferrable initially deferred for each row execute function private.library_changed();
create constraint trigger member_changed after insert or update on public.members
 deferrable initially deferred for each row execute function private.library_changed();
alter publication supabase_realtime add table public.library_updates;
