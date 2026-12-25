begin;
insert into public.categories(name,slug) values ('Teknologi','teknologi'),('Pendidikan','pendidikan'),('Sains','sains'),('Sastra','sastra') on conflict do nothing;
insert into public.books(category_id,book_code,title,author,total_stock,is_published)
select c.id,x.code,x.title,x.author,x.stock,true from (values
 ('teknologi','DEMO-01','Pemrograman Web Modern','Rani Putri',4),
 ('pendidikan','DEMO-02','Belajar di Era Digital','Dwi Lestari',2),
 ('sains','DEMO-03','Mengenal Tata Surya','Bayu Hadi',3),
 ('sastra','DEMO-04','Cerita dari Pesisir','Ayu Wati',1)
) x(slug,code,title,author,stock) join public.categories c using(slug) on conflict do nothing;
commit;
