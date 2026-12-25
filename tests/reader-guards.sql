begin;
do $$
declare b uuid; m uuid; u uuid; a uuid; r uuid; d date:=(now() at time zone 'Asia/Jakarta')::date; n int;
begin
 select id,available_stock into strict b,n from public.books where book_code='BK-003' for update;
 select id into strict a from auth.users where email='admin@perpustakaan.example';
 select id into strict u from auth.users where email='user@perpustakaan.example';
 select id into strict m from public.members where profile_id=u;
 perform set_config('request.jwt.claim.sub',u::text,true);
 r:=public.circulation('request',b);
 begin perform public.circulation('request',b); raise exception 'duplicate allowed'; exception when others then if sqlerrm not like 'Buku sudah%' then raise; end if; end;
 begin perform public.circulation('approve',r); raise exception 'user approved'; exception when insufficient_privilege then null; end;
 perform public.circulation('cancel',r);
 assert exists(select from private.requests where id=r and state='cancelled');
 r:=public.circulation('request',b);
 perform set_config('request.jwt.claim.sub',a::text,true);
 begin perform public.create_loan(b,m,d,d+7,null); raise exception 'manual allowed'; exception when others then if sqlerrm not like 'Periksa pengajuan%' then raise; end if; end;
 perform public.circulation('approve',r);
 assert (select available_stock=n-1 from public.books where id=b);
 perform public.circulation('reject',r,'Uji penolakan');
 assert (select available_stock=n from public.books where id=b);
 perform set_config('request.jwt.claim.sub',u::text,true);
 assert public.read_circulation()->'requests' @> '[{"state":"rejected","reason":"Uji penolakan"}]'::jsonb;
 update public.books set available_stock=0 where id=b;
 begin perform public.circulation('request',b); raise exception 'zero stock accepted'; exception when others then if sqlerrm not like 'Buku tidak tersedia%' then raise; end if; end;
end $$;
select 'passed' as circulation_tests;
rollback;
