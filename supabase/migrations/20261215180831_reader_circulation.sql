alter table public.members add column profile_id uuid unique references public.profiles(id) on delete restrict;
create function private.enroll_reader() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.role='user' then
  insert into public.members(profile_id,full_name,email)
  select new.id,new.full_name,u.email from auth.users u where u.id=new.id
  on conflict(profile_id) do nothing;
 end if;
 return new;
end $$;
revoke all on function private.enroll_reader() from public,anon,authenticated;
create trigger enroll_reader after insert or update of role on public.profiles for each row execute function private.enroll_reader();
insert into public.members(profile_id,full_name,email)
select p.id,p.full_name,u.email from public.profiles p join auth.users u on u.id=p.id where p.role='user';

create table private.requests(
 id uuid primary key default gen_random_uuid(),
 member_id uuid not null references public.members on delete restrict,
 book_id uuid not null references public.books on delete restrict,
 state text not null default 'pending' check(state in ('pending','ready','cancelled','rejected','issued')),
 reason text, loan_id uuid unique references public.loans on delete restrict,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 handled_by uuid references public.profiles,
 check ((state='issued')=(loan_id is not null))
);
alter table private.requests enable row level security;
revoke all on private.requests from public,anon,authenticated;
create trigger stamp before update on private.requests for each row execute function private.touch();
create unique index one_request on private.requests(member_id,book_id) where state in ('pending','ready');
create index request_member on private.requests(member_id);
create index request_book on private.requests(book_id);
create index request_handler on private.requests(handled_by);

create function private.circulation(p_action text,p_id uuid,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 r private.requests; m public.members; b public.books; result uuid;
 d date := (now() at time zone 'Asia/Jakarta')::date;
begin
 if p_action='request' then
  select * into b from public.books where id=p_id and is_active and is_published and open_edition is null for update;
  if not found or b.available_stock<1 then raise exception 'Buku tidak tersedia.'; end if;
  select a.* into m from public.members a join public.profiles p on a.profile_id=p.id
    where p.id=auth.uid() and p.role='user' and p.is_active and a.is_active and a.registered_at<=d for share;
  if not found then raise exception 'Keanggotaan belum aktif.'; end if;
  if exists(select from public.loans where member_id=m.id and book_id=b.id and return_date is null)
    or exists(select from private.requests where member_id=m.id and book_id=b.id and state in ('pending','ready'))
    then raise exception 'Buku sudah diajukan atau dipinjam.'; end if;
  insert into private.requests(member_id,book_id) values(m.id,b.id) returning id into result;
  return result;
 end if;
 if p_action is distinct from 'cancel' and not private.admin() then raise exception 'Akses ditolak' using errcode='42501'; end if;
 select * into r from private.requests where id=p_id for update;
 if not found then raise exception 'Pengajuan tidak tersedia.'; end if;
 if p_action='cancel' then
  if r.state<>'pending' or not exists(select from public.members where id=r.member_id and profile_id=auth.uid())
    then raise exception 'Pengajuan tidak bisa dibatalkan.'; end if;
  update private.requests set state='cancelled' where id=r.id;
 elsif p_action='reject' and r.state in ('pending','ready') then
  if coalesce(length(trim(p_reason)),0) not between 1 and 300 then raise exception 'Isi alasan penolakan (1–300 karakter).'; end if;
  if r.state='ready' then update public.books set available_stock=available_stock+1 where id=r.book_id; end if;
  update private.requests set state='rejected',reason=trim(p_reason),handled_by=auth.uid() where id=r.id;
 elsif (p_action='approve' and r.state='pending') or (p_action='issue' and r.state='ready') then
  select * into b from public.books where id=r.book_id and is_active and is_published and open_edition is null for update;
  if not found then raise exception 'Buku tidak aktif.'; end if;
  perform from public.members a join public.profiles p on a.profile_id=p.id
    where a.id=r.member_id and a.is_active and a.registered_at<=d and p.role='user' and p.is_active for share;
  if not found then raise exception 'Anggota tidak aktif.'; end if;
  if exists(select from public.loans where member_id=r.member_id and book_id=b.id and return_date is null)
    then raise exception 'Buku masih dipinjam anggota ini.'; end if;
  if p_action='approve' then
   if b.available_stock<1 then raise exception 'Stok habis.'; end if;
   update public.books set available_stock=available_stock-1 where id=b.id;
   update private.requests set state='ready',handled_by=auth.uid() where id=r.id;
  else
   insert into public.loans(member_id,book_id,loan_date,due_date,created_by)
     values(r.member_id,b.id,d,d+7,auth.uid()) returning id into result;
   update private.requests set state='issued',loan_id=result,handled_by=auth.uid() where id=r.id;
   return result;
  end if;
 else raise exception 'Status sudah berubah. Muat ulang daftar.'; end if;
 return r.id;
end $$;
create function public.circulation(p_action text,p_id uuid,p_reason text default null) returns uuid language sql security invoker set search_path='' as $$
 select private.circulation(p_action,p_id,p_reason)
$$;

create function private.read_circulation() returns jsonb language sql stable security definer set search_path='' as $$
 with me as (select m.* from public.members m join public.profiles p on p.id=m.profile_id
 where p.id=auth.uid() and p.role='user' and p.is_active)
 select jsonb_build_object(
 'member',(select jsonb_build_object('full_name',full_name,'member_number',member_number,'is_active',is_active,'registered_at',registered_at) from me),
 'requests',coalesce((select jsonb_agg(jsonb_build_object(
 'id',r.id,'book_id',b.id,'title',b.title,'name',m.full_name,'number',m.member_number,'state',r.state,
 'reason',r.reason,'requested', (r.created_at at time zone 'Asia/Jakarta')::date) order by r.created_at desc)
 from private.requests r join public.members m on m.id=r.member_id join public.books b on b.id=r.book_id
 where r.state<>'issued' and ((select private.admin()) or r.member_id in (select id from me))),'[]'::jsonb),
 'loans',coalesce((select jsonb_agg(jsonb_build_object(
 'id',l.id,'book_id',b.id,'title',b.title,'loan_code',l.loan_code,'loan_date',l.loan_date,'due_date',l.due_date,
 'return_date',l.return_date) order by l.created_at desc)
 from public.loans l join public.books b on b.id=l.book_id where l.member_id in (select id from me)),'[]'::jsonb))
$$;
create function public.read_circulation() returns jsonb language sql stable security invoker set search_path='' as $$
 select private.read_circulation()
$$;
revoke all on function private.read_circulation(),public.read_circulation(),private.circulation(text,uuid,text),public.circulation(text,uuid,text) from public,anon,authenticated;
grant execute on function private.read_circulation(),public.read_circulation(),private.circulation(text,uuid,text),public.circulation(text,uuid,text) to authenticated;

