begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003');
insert into public.profiles(id,full_name,role,is_active) values ('10000000-0000-4000-8000-000000000001','Test','admin',true),('10000000-0000-4000-8000-000000000002','Test','admin',false),('10000000-0000-4000-8000-000000000003','Test','user',true);
insert into public.digital_documents(title,drive_file_id,created_by,is_published,web_view_link,last_synced_at) select 'test','test_document_'||v,'10000000-0000-4000-8000-000000000001',v,'https://drive.google.com/test',now() from (values(true),(false)) t(v);
set local role anon;
do $$begin
assert (select count(id) from public.digital_documents where title='test')=1;
begin perform from public.members;raise exception 'anon members';exception when insufficient_privilege then null;end;
begin insert into public.categories(name,slug) values ('bad','bad');raise exception 'anon write';exception when insufficient_privilege then null;end;
end$$;
set local role authenticated;
do $$
declare b uuid;m uuid;c uuid;l uuid;s jsonb;u text;
begin
foreach u in array array['2','3'] loop
perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-00000000000'||u,true);
assert not private.admin();
begin update public.profiles set role='admin';raise exception 'escalation';exception when insufficient_privilege then null;end;
begin perform public.get_dashboard_stats();raise exception 'stats';exception when insufficient_privilege then null;end;
end loop;
perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
insert into public.categories(name,slug) values ('test','test') returning id into c;
insert into public.books(category_id,book_code,title,author,total_stock) values(c,'test','test','test',1) returning id into b;
insert into public.members(full_name,registered_at) values('test',current_date-10) returning id into m;
update public.books set title='updated' where id=b;
update public.members set full_name='updated' where id=m;
begin update public.books set available_stock=2;raise exception 'direct stock';exception when insufficient_privilege then null;end;
begin perform public.create_loan(b,m,current_date,current_date-1,null);assert false;exception when raise_exception then null;end;
l:=public.create_loan(b,m,current_date-3,current_date-2,null);
assert (select available_stock from public.books where id=b)=0;
begin perform public.create_loan(b,m,current_date,current_date,null);assert false;exception when raise_exception then null;end;
begin perform public.adjust_book_stock(b,0);assert false;exception when raise_exception then null;end;
begin delete from public.members where id=m;assert false;exception when foreign_key_violation then null;end;
begin delete from public.books where id=b;assert false;exception when foreign_key_violation then null;end;
begin delete from public.categories where id=c;assert false;exception when foreign_key_violation then null;end;
perform public.adjust_book_stock(b,2);
assert (select available_stock from public.books where id=b)=1;
s:=public.get_dashboard_stats();
assert (s->'trend'->-1->>'late')::int>=1;
assert (s->>'total')::int-(s->>'available')::int=(s->'trend'->-1->>'active')::int;
perform public.return_loan(l,current_date);
begin perform public.return_loan(l,current_date);assert false;exception when raise_exception then null;end;
assert (select available_stock from public.books where id=b)=2;
update public.members set is_active=false where id=m;
begin perform public.create_loan(b,m,current_date,current_date,null);assert false;exception when raise_exception then null;end;
end $$;
rollback;
