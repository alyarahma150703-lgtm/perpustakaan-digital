begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create sequence if not exists private.members_seq;
create sequence if not exists private.loans_seq;
grant usage on sequence private.members_seq to authenticated;

create table if not exists public.profiles(
 id uuid primary key references auth.users on delete cascade,
 full_name text not null check(trim(full_name)<>''),
 role text not null default 'user' check(role in ('admin','user')),
 is_active boolean not null default false, avatar_url text
);
create table if not exists public.categories(
 id uuid primary key default gen_random_uuid(), name text not null unique check(trim(name)<>''),
 slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),description text
);
create table if not exists public.books(
 id uuid primary key default gen_random_uuid(),category_id uuid not null references public.categories on delete restrict,
 book_code text not null unique check(trim(book_code)<>''),isbn text unique check(trim(isbn)<>''),
 title text not null check(trim(title)<>''),author text not null check(trim(author)<>''),
 publisher text,publication_year integer check(publication_year between 1 and 9999),description text,
 cover_url text check(cover_url ~ '^https://'),
 total_stock integer not null default 0,available_stock integer not null default 0 check(available_stock between 0 and total_stock),
 is_active boolean not null default true,is_published boolean not null default false
);
create table if not exists public.members(
 id uuid primary key default gen_random_uuid(),
 member_number text not null unique default ('MBR-'||lpad(nextval('private.members_seq')::text,6,'0')) check(trim(member_number)<>''),
 full_name text not null check(trim(full_name)<>''),email text check(email ~ '^[^ @]+@[^ @]+[.][^ @]+$'),
 phone text check(phone ~ '^[+0-9() -]{5,24}$'),
 registered_at date not null default (now() at time zone 'Asia/Jakarta')::date,
 is_active boolean not null default true
);
create table if not exists public.loans(
 id uuid primary key default gen_random_uuid(),loan_code text not null unique default ('TRX-'||lpad(nextval('private.loans_seq')::text,6,'0')),
 book_id uuid not null references public.books on delete restrict,member_id uuid not null references public.members on delete restrict,
 loan_date date not null,due_date date not null check(due_date>=loan_date),return_date date check(return_date>=loan_date),
 status text not null default 'borrowed',notes text,created_by uuid not null references public.profiles on delete restrict,
 returned_by uuid references public.profiles on delete restrict,
 check((status='borrowed' and return_date is null and returned_by is null) or
 (status='returned' and return_date is not null and returned_by is not null))
);
create table if not exists public.digital_documents(
 id uuid primary key default gen_random_uuid(),book_id uuid references public.books on delete set null,
 title text not null check(trim(title)<>''),description text,drive_file_id text not null unique check(drive_file_id ~ '^[A-Za-z0-9_-]{10,200}$'),
 mime_type text,file_size bigint check(file_size>=0),web_view_link text check(web_view_link ~ '^https://(drive|docs)[.]google[.]com/'),
 thumbnail_url text,is_published boolean not null default false,last_synced_at timestamptz,
 created_by uuid not null references public.profiles on delete restrict,
 check(not is_published or (last_synced_at is not null and web_view_link is not null))
);
create index if not exists category_books on public.books(category_id);
create index if not exists loans_book on public.loans(book_id);
create index if not exists loans_member on public.loans(member_id);
create index if not exists loans_due on public.loans(status,due_date);
create index if not exists loans_creator on public.loans(created_by);
create index if not exists loans_receiver on public.loans(returned_by);
create index if not exists docs_creator on public.digital_documents(created_by);
create index if not exists docs_book on public.digital_documents(book_id);

create or replace function private.touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now(); return new; end $$;
create or replace function private.admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.profiles where id=auth.uid() and role='admin' and is_active)
$$;
do $$
declare t text;
begin
 foreach t in array array['profiles','categories','books','members','loans','digital_documents'] loop
 execute format('alter table public.%I add column if not exists created_at timestamptz not null default now(), add column if not exists updated_at timestamptz not null default now()',t);
 execute format('create or replace trigger stamp before update on public.%I for each row execute function private.touch()',t);
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('drop policy if exists staff on public.%I',t);
 if t<>'profiles' then
 execute format('create policy staff on public.%I for all to authenticated using ((select private.admin())) with check ((select private.admin()))',t);
 end if;
 end loop;
end $$;
drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select to authenticated using(id=(select auth.uid()));
drop policy if exists catalog on public.books;
create policy catalog on public.books for select to anon,authenticated using(is_active and is_published);
drop policy if exists subjects on public.categories;
create policy subjects on public.categories for select to anon,authenticated using(true);
drop policy if exists files on public.digital_documents;
create policy files on public.digital_documents for select to anon,authenticated using(is_published);
grant select on public.categories,public.books to anon;
grant select(id,book_id,title,description,drive_file_id,mime_type,file_size,web_view_link,thumbnail_url,last_synced_at,is_published,created_at,updated_at) on public.digital_documents to anon;
grant insert(name,slug,description),update(name,slug,description),delete on public.categories to authenticated;
grant insert(full_name,email,phone,registered_at,is_active),update(full_name,email,phone,registered_at,is_active),delete on public.members to authenticated;
grant insert(category_id,book_code,isbn,title,author,publisher,publication_year,description,cover_url,total_stock,is_active,is_published),
 update(category_id,book_code,isbn,title,author,publisher,publication_year,description,cover_url,is_active,is_published),delete on public.books to authenticated;
grant delete on public.digital_documents to authenticated;
grant select,insert,update on public.digital_documents to service_role;
create or replace function private.initial_stock() returns trigger language plpgsql set search_path='' as $$
begin new.available_stock=new.total_stock; return new; end $$;
create or replace trigger initial before insert on public.books for each row execute function private.initial_stock();

revoke execute on function private.touch(),private.initial_stock(),private.admin() from public,anon,authenticated;
grant execute on function private.admin() to authenticated;

create or replace function private.create_loan(p_book uuid,p_member uuid,p_date date,p_due date,p_notes text) returns uuid
 language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not private.admin() then raise exception 'Akses ditolak' using errcode='42501'; end if;
 if p_due<p_date or p_date>(now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal pinjam atau jatuh tempo tidak valid'; end if;
 perform from public.books where id=p_book and is_active and available_stock>0 for update;
 if not found then raise exception 'Buku tidak aktif atau stok habis'; end if;
 perform from public.members where id=p_member and is_active and registered_at<=p_date for share;
 if not found then raise exception 'Anggota tidak aktif atau belum terdaftar pada tanggal tersebut'; end if;
 insert into public.loans(book_id,member_id,loan_date,due_date,notes,created_by)
 values(p_book,p_member,p_date,p_due,p_notes,auth.uid()) returning id into result;
 update public.books set available_stock=available_stock-1 where id=p_book;
 return result;
end $$;
create or replace function public.create_loan(p_book uuid,p_member uuid,p_date date,p_due date,p_notes text) returns uuid
 language sql security invoker set search_path='' as $$select private.create_loan(p_book,p_member,p_date,p_due,p_notes)$$;
revoke execute on function private.create_loan(uuid,uuid,date,date,text),public.create_loan(uuid,uuid,date,date,text) from public,anon,authenticated;
grant execute on function private.create_loan(uuid,uuid,date,date,text),public.create_loan(uuid,uuid,date,date,text) to authenticated;

create or replace function private.return_loan(p_id uuid,p_date date) returns void
 language plpgsql security definer set search_path='' as $$
declare item public.loans;
begin
 if not private.admin() then raise exception 'Akses ditolak' using errcode='42501'; end if;
 select * into item from public.loans where id=p_id for update;
 if not found or item.status<>'borrowed' then raise exception 'Transaksi tidak ditemukan atau sudah dikembalikan'; end if;
 if p_date<item.loan_date or p_date>(now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal kembali tidak valid'; end if;
 perform from public.books where id=item.book_id for update;
 update public.loans set status='returned',return_date=p_date,returned_by=auth.uid() where id=p_id;
 update public.books set available_stock=available_stock+1 where id=item.book_id;
end $$;
create or replace function public.return_loan(p_id uuid,p_date date) returns void
 language sql security invoker set search_path='' as $$select private.return_loan(p_id,p_date)$$;
revoke execute on function private.return_loan(uuid,date),public.return_loan(uuid,date) from public,anon,authenticated;
grant execute on function private.return_loan(uuid,date),public.return_loan(uuid,date) to authenticated;

create or replace function private.adjust_book_stock(p_book uuid,p_total integer) returns void
 language plpgsql security definer set search_path='' as $$
declare used integer;
begin
 if not private.admin() then raise exception 'Akses ditolak' using errcode='42501'; end if;
 select total_stock-available_stock into strict used from public.books where id=p_book for update;
 if p_total<used then raise exception 'Stok kurang dari jumlah yang dipinjam'; end if;
 update public.books set total_stock=p_total,available_stock=p_total-used where id=p_book;
end $$;
create or replace function public.adjust_book_stock(p_book uuid,p_total integer) returns void
 language sql security invoker set search_path='' as $$select private.adjust_book_stock(p_book,p_total)$$;
revoke execute on function private.adjust_book_stock(uuid,integer),public.adjust_book_stock(uuid,integer) from public,anon,authenticated;
grant execute on function private.adjust_book_stock(uuid,integer),public.adjust_book_stock(uuid,integer) to authenticated;

create or replace function private.get_dashboard_stats() returns jsonb
 language plpgsql security definer set search_path='' as $$
begin
 if not private.admin() then raise exception 'Akses ditolak' using errcode='42501'; end if;
 return (with months as (
 select m::date as start_date,least((now() at time zone 'Asia/Jakarta')::date,(m+interval '1 month - 1 day')::date) as d
 from generate_series(date_trunc('month',(now() at time zone 'Asia/Jakarta')::date::timestamp)-interval '11 months',date_trunc('month',(now() at time zone 'Asia/Jakarta')::date::timestamp),interval '1 month') m
 ),trend as (
 select start_date as month,
 (select count(*) from public.loans where loan_date between start_date and d) as borrowed,
 (select count(*) from public.loans where return_date between start_date and d) as returned,
 (select count(*) from public.loans where loan_date<=d and (return_date is null or return_date>d)) as active,
 (select count(*) from public.loans where due_date<d and (return_date is null or return_date>d)) as late,
 (select count(*) from public.books where (created_at at time zone 'Asia/Jakarta')::date<=d) as titles,
 (select count(*) from public.members where registered_at<=d) as members from months
 ),popular as (
 select b.id,b.title,b.cover_url,count(*) as amount from public.loans l join public.books b on l.book_id=b.id group by b.id order by amount desc,b.id limit 3
 ),recent as (
 select l.loan_code,l.loan_date,l.return_date,l.due_date,b.title,b.cover_url,m.full_name,m.member_number
 from public.loans l join public.books b on b.id=l.book_id join public.members m on m.id=l.member_id order by l.updated_at desc,l.id limit 3
 ),composition as (
 select c.name,sum(b.total_stock) as value from public.categories c join public.books b on b.category_id=c.id group by c.id having sum(b.total_stock)>0 order by value desc,c.name
 )
 select jsonb_build_object('trend',(select jsonb_agg(t order by t.month) from trend t),
 'popular',coalesce((select jsonb_agg(p) from popular p),'[]'),
 'recent',coalesce((select jsonb_agg(r) from recent r),'[]'),
 'composition',coalesce((select jsonb_agg(c) from composition c),'[]'),
 'transactions',(select count(*) from public.loans),
 'total',coalesce(sum(total_stock),0),'available',coalesce(sum(available_stock),0)) from public.books);
end $$;
create or replace function public.get_dashboard_stats() returns jsonb
 language sql security invoker set search_path='' as $$select private.get_dashboard_stats()$$;
revoke execute on function private.get_dashboard_stats(),public.get_dashboard_stats() from public,anon,authenticated;
grant execute on function private.get_dashboard_stats(),public.get_dashboard_stats() to authenticated;
commit;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('open-books','open-books',true,20971520,array['application/pdf','image/jpeg']) on conflict(id) do nothing;
drop policy if exists open_books_insert on storage.objects;
create policy open_books_insert on storage.objects for insert to authenticated with check (bucket_id='open-books' and (select private.admin()));
alter table public.books add column if not exists open_edition jsonb;
grant insert(open_edition) on public.books to authenticated;
notify pgrst,'reload schema';
