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
 if exists(select from private.requests where member_id=p_member and book_id=p_book and state in ('pending','ready'))
 or exists(select from public.loans where member_id=p_member and book_id=p_book and return_date is null)
 then raise exception 'Periksa pengajuan atau pinjaman aktif untuk buku ini.'; end if;
 insert into public.loans(book_id,member_id,loan_date,due_date,notes,created_by)
 values(p_book,p_member,p_date,p_due,p_notes,auth.uid()) returning id into result;
 update public.books set available_stock=available_stock-1 where id=p_book;
 return result;
end $$;

