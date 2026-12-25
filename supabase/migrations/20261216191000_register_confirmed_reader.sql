create or replace function private.register_reader() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
 if new.email_confirmed_at is not null and new.email is not null
    and new.raw_user_meta_data->>'registration' = 'library'
    and nullif(trim(new.raw_user_meta_data->>'full_name'),'') is not null then
   insert into public.profiles(id,full_name,role,is_active)
   values(new.id,left(trim(new.raw_user_meta_data->>'full_name'),100),'user',true)
   on conflict(id) do nothing;
 end if;
 return new;
end $$;
revoke all on function private.register_reader() from public, anon, authenticated;
create trigger register_reader after insert or update of email_confirmed_at on auth.users
for each row execute function private.register_reader();