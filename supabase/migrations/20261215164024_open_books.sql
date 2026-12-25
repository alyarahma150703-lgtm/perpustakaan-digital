insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('open-books','open-books',true,20971520,array['application/pdf','image/jpeg']) on conflict(id) do nothing;
drop policy if exists open_books_insert on storage.objects;
create policy open_books_insert on storage.objects for insert to authenticated with check (bucket_id='open-books' and (select private.admin()));
alter table public.books add column if not exists open_edition jsonb;
grant insert(open_edition) on public.books to authenticated;
notify pgrst,'reload schema';
