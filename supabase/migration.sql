-- =====================================================================
-- WEST TREK — Supabase migration (jalankan utuh di Supabase SQL Editor)
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- TABEL ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  address text,
  role text not null default 'customer' check (role in ('admin','customer')),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique,
  category_id uuid references public.categories(id) on delete set null,
  description text,
  specifications text,
  daily_price integer not null check (daily_price >= 0),
  weekly_price integer check (weekly_price is null or weekly_price >= 0),
  total_stock integer not null default 1 check (total_stock >= 0),
  condition text default 'Baik',
  size_capacity text,
  status text not null default 'available' check (status in ('available','unavailable','maintenance')),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products(category_id);
create index products_published_idx on public.products(is_published, status);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  storage_path text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images(product_id, sort_order);

create table public.rentals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  rental_code text not null unique,
  start_date date not null,
  end_date date not null,
  status text not null default 'pending'
    check (status in ('pending','confirmed','awaiting_payment','paid','active_rental','returned','completed','cancelled')),
  total_price integer not null check (total_price >= 0),
  notes text,
  created_at timestamptz not null default now(),
  constraint rental_dates_ok check (end_date > start_date)
);
create index rentals_user_idx on public.rentals(user_id);
create index rentals_status_idx on public.rentals(status);
create index rentals_dates_idx on public.rentals(start_date, end_date);

create table public.rental_items (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  daily_price integer not null check (daily_price >= 0),
  subtotal integer not null check (subtotal >= 0)
);
create index rental_items_rental_idx on public.rental_items(rental_id);
create index rental_items_product_idx on public.rental_items(product_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  rental_id uuid not null references public.rentals(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount integer not null check (amount > 0),
  payment_method text not null check (payment_method in ('transfer','qris','cash')),
  proof_image text,
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','rejected')),
  verified_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index payments_rental_idx on public.payments(rental_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, is_read);

create table public.settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- FUNGSI BANTU ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- profil otomatis saat user mendaftar (role SELALU customer)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
          new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- role tidak boleh diubah dari browser (hanya lewat SQL Editor / service role)
create or replace function public.protect_role() returns trigger language plpgsql security definer as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null then
    raise exception 'Role tidak boleh diubah dari aplikasi';
  end if;
  return new;
end $$;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- ---------- KETERSEDIAAN BERDASARKAN TANGGAL ----------
create or replace function public.available_qty(p_product uuid, p_start date, p_end date)
returns integer language sql stable security definer set search_path = public as $$
  select greatest(0, p.total_stock - coalesce((
    select sum(ri.quantity) from public.rental_items ri
    join public.rentals r on r.id = ri.rental_id
    where ri.product_id = p.id
      and r.status in ('pending','confirmed','awaiting_payment','paid','active_rental')
      and r.start_date < p_end and p_start < r.end_date
  ), 0))::int
  from public.products p where p.id = p_product
$$;

create or replace function public.products_availability(p_start date, p_end date)
returns table (product_id uuid, available integer)
language sql stable security definer set search_path = public as $$
  select p.id, public.available_qty(p.id, p_start, p_end)
  from public.products p where p.is_published or public.is_admin()
$$;

create or replace function public.calc_price(p_days int, p_daily int, p_weekly int) returns int
language sql immutable as $$
  select case when p_weekly is not null and p_weekly > 0 and p_days >= 7
    then (p_days / 7) * p_weekly + (p_days % 7) * p_daily
    else p_days * p_daily end
$$;

-- ---------- PEMESANAN (divalidasi server, anti bentrok) ----------
create or replace function public.create_rental(p_items jsonb, p_start date, p_end date, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_rental uuid := gen_random_uuid();
  v_days int; v_total int := 0; v_item jsonb; v_prod public.products%rowtype;
  v_qty int; v_sub int; v_avail int; v_code text;
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu'; end if;
  if p_start is null or p_end is null or p_start < current_date then raise exception 'Tanggal sewa tidak valid'; end if;
  if p_end <= p_start then raise exception 'Tanggal pengembalian harus setelah tanggal sewa'; end if;
  if p_end - p_start > 60 then raise exception 'Durasi sewa maksimal 60 hari'; end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then raise exception 'Pilih minimal satu barang'; end if;
  v_days := p_end - p_start;
  v_code := 'WT-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text), 1, 4));

  insert into public.rentals (id, user_id, rental_code, start_date, end_date, status, total_price, notes)
  values (v_rental, v_uid, v_code, p_start, p_end, 'pending', 0, left(p_notes, 500));

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'Jumlah barang tidak valid'; end if;
    select * into v_prod from public.products
      where id = (v_item->>'product_id')::uuid and is_published and status = 'available'
      for update;                                  -- kunci baris: mencegah dua pembeli rebutan stok
    if not found then raise exception 'Produk tidak tersedia'; end if;
    v_avail := public.available_qty(v_prod.id, p_start, p_end);
    if v_qty > v_avail then
      raise exception 'Stok % pada tanggal tersebut hanya tersisa %', v_prod.name, v_avail;
    end if;
    v_sub := public.calc_price(v_days, v_prod.daily_price, v_prod.weekly_price) * v_qty;
    insert into public.rental_items (rental_id, product_id, quantity, daily_price, subtotal)
    values (v_rental, v_prod.id, v_qty, v_prod.daily_price, v_sub);
    v_total := v_total + v_sub;
  end loop;

  update public.rentals set total_price = v_total where id = v_rental;
  return v_rental;
end $$;

create or replace function public.cancel_rental(p_rental uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.rentals set status = 'cancelled'
  where id = p_rental and user_id = auth.uid()
    and status in ('pending','confirmed','awaiting_payment');
  if not found then raise exception 'Pesanan tidak dapat dibatalkan'; end if;
end $$;

-- ---------- NOTIFIKASI & SINKRON PEMBAYARAN ----------
create or replace function public.rental_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare labels jsonb := '{"pending":"Menunggu konfirmasi","confirmed":"Dikonfirmasi","awaiting_payment":"Menunggu pembayaran","paid":"Sudah dibayar","active_rental":"Sedang disewa","returned":"Barang dikembalikan","completed":"Selesai","cancelled":"Dibatalkan"}';
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, title, message)
    select id, 'Pesanan baru', 'Pesanan ' || new.rental_code || ' menunggu konfirmasi.'
    from public.profiles where role = 'admin';
  elsif new.status is distinct from old.status then
    insert into public.notifications (user_id, title, message)
    values (new.user_id, 'Status pesanan diperbarui',
            'Pesanan ' || new.rental_code || ': ' || (labels->>new.status));
  end if;
  return new;
end $$;
create trigger rentals_notify after insert or update on public.rentals
  for each row execute function public.rental_notify();

create or replace function public.payment_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, title, message)
    select id, 'Bukti pembayaran masuk', 'Ada pembayaran baru yang perlu diperiksa.' from public.profiles where role = 'admin';
  elsif new.payment_status is distinct from old.payment_status then
    if new.payment_status = 'paid' then
      update public.rentals set status = 'paid'
      where id = new.rental_id and status in ('pending','confirmed','awaiting_payment');
    end if;
    insert into public.notifications (user_id, title, message)
    values (new.user_id, 'Status pembayaran',
            case new.payment_status when 'paid' then 'Pembayaran Anda telah diverifikasi.'
                 else 'Bukti pembayaran ditolak, silakan unggah ulang.' end);
  end if;
  return new;
end $$;
create trigger payments_sync after insert or update on public.payments
  for each row execute function public.payment_sync();

-- ---------- ROW LEVEL SECURITY ----------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.rentals enable row level security;
alter table public.rental_items enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table public.settings enable row level security;

create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy categories_read on public.categories for select using (true);
create policy categories_write on public.categories for all using (public.is_admin()) with check (public.is_admin());

create policy products_read on public.products for select using (is_published or public.is_admin());
create policy products_write on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy images_read on public.product_images for select using (
  exists (select 1 from public.products p where p.id = product_id and (p.is_published or public.is_admin())));
create policy images_write on public.product_images for all using (public.is_admin()) with check (public.is_admin());

create policy rentals_select on public.rentals for select using (user_id = auth.uid() or public.is_admin());
create policy rentals_update on public.rentals for update using (public.is_admin()) with check (public.is_admin());
-- INSERT hanya lewat fungsi create_rental (tidak ada policy insert)

create policy items_select on public.rental_items for select using (
  exists (select 1 from public.rentals r where r.id = rental_id and (r.user_id = auth.uid() or public.is_admin())));

create policy payments_select on public.payments for select using (user_id = auth.uid() or public.is_admin());
create policy payments_insert on public.payments for insert with check (
  user_id = auth.uid() and payment_status = 'pending'
  and exists (select 1 from public.rentals r where r.id = rental_id and r.user_id = auth.uid()
              and r.status not in ('cancelled','completed')));
create policy payments_update on public.payments for update using (public.is_admin()) with check (public.is_admin());

create policy notif_select on public.notifications for select using (user_id = auth.uid());
create policy notif_update on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete using (user_id = auth.uid());

create policy settings_read on public.settings for select using (true);
create policy settings_write on public.settings for all using (public.is_admin()) with check (public.is_admin());

grant execute on function public.create_rental(jsonb, date, date, text) to authenticated;
grant execute on function public.cancel_rental(uuid) to authenticated;
grant execute on function public.available_qty(uuid, date, date) to anon, authenticated;
grant execute on function public.products_availability(date, date) to anon, authenticated;

-- ---------- STORAGE ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', true, 3145728, array['image/jpeg','image/png','image/webp']),
  ('payment-proofs', 'payment-proofs', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "product images public read" on storage.objects for select using (bucket_id = 'product-images');
create policy "product images admin write" on storage.objects for insert with check (bucket_id = 'product-images' and public.is_admin());
create policy "product images admin update" on storage.objects for update using (bucket_id = 'product-images' and public.is_admin());
create policy "product images admin delete" on storage.objects for delete using (bucket_id = 'product-images' and public.is_admin());

create policy "proof upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "proof read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- DATA AWAL ----------
insert into public.settings (key, value) values
 ('business', '{"name":"WEST TREK","tagline":"Outdoors Equipment — Your Safety & Tools","address":"Tamantirto, Kasihan, Bantul, DIY","whatsapp":"6288215581561","phone":"0882-1558-1561","instagram":"west.trek","maps_url":"https://share.google/Bm3MuKNzoeKg46dBA","map_query":"Tamantirto Kasihan Bantul"}'),
 ('payment', '{"dp_percent":50,"methods":[{"type":"transfer","label":"Transfer Bank","detail":"Isi nomor rekening di Admin > Pengaturan"},{"type":"qris","label":"QRIS","detail":"Hubungi admin untuk kode QRIS"},{"type":"cash","label":"Bayar Langsung","detail":"Bayar saat pengambilan barang di lokasi"}]}')
on conflict (key) do nothing;

insert into public.categories (name, slug, description) values
 ('Tenda','tenda','Tenda double layer untuk 2–4 orang'),
 ('Carrier / Tas Gunung','carrier','Carrier dan tas gunung berbagai kapasitas'),
 ('Sleeping Bag','sleeping-bag','Sleeping bag hangat untuk malam di gunung'),
 ('Matras','matras','Alas tidur dan pelindung dingin'),
 ('Peralatan Masak','peralatan-masak','Nesting, kompor, gas, dan perlengkapan makan'),
 ('Lampu Camping','lampu-camping','Lentera dan headlamp'),
 ('Meja & Kursi','meja-kursi','Meja dan kursi outdoor'),
 ('Perlengkapan Lainnya','lainnya','Jaket, sepatu, trekking pole, dan aksesori')
on conflict (slug) do nothing;

-- Produk awal dari daftar harga brosur (stok awal 3 = placeholder, ubah di dashboard Admin)
do $$
declare r record; pid uuid;
begin
  for r in select * from (values
    ('Tenda Compas Kapasitas 2 Alloy','tenda-compas-2-alloy','tenda',35000,'Tenda double layer rangka alloy untuk 2 orang.','2 orang','/products/tenda-compas-2.png'),
    ('Tenda Compas Kapasitas 4 Alloy','tenda-compas-4-alloy','tenda',50000,'Tenda double layer rangka alloy untuk 4 orang.','4 orang','/products/tenda-compas-4.png'),
    ('Tenda Tendaki Kapasitas 4 Fiber','tenda-tendaki-4-fiber','tenda',45000,'Tenda double layer rangka fiber untuk 4 orang.','4 orang','/products/tenda-tendaki-4.png'),
    ('Carrier Eiger 35L','carrier-eiger-35l','carrier',30000,'Carrier Eiger untuk pendakian singkat.','35 L','/products/eiger-35.png'),
    ('Carrier Eiger 45L','carrier-eiger-45l','carrier',40000,'Carrier Eiger untuk pendakian 2–3 hari.','45 L',null),
    ('Carrier Eiger 55L - 60L','carrier-eiger-55-60l','carrier',55000,'Carrier Eiger kapasitas besar.','55–60 L',null),
    ('Carrier Reptil 60L','carrier-reptil-60l','carrier',30000,'Carrier Reptil 60 liter.','60 L',null),
    ('Carrier Consina Arei 45L','carrier-consina-arei-45l','carrier',25000,'Carrier Consina Arei 45 liter.','45 L',null),
    ('Carrier Consina Arei 60L','carrier-consina-arei-60l','carrier',30000,'Carrier Consina Arei 60 liter.','60 L',null),
    ('Sleeping Bag Eiger / Consina','sleeping-bag-eiger-consina','sleeping-bag',20000,'Sleeping bag merek Eiger atau Consina.',null,null),
    ('Sleeping Bag Bulang / Polar','sleeping-bag-bulang-polar','sleeping-bag',10000,'Sleeping bag bulu atau polar.',null,null),
    ('Matras','matras','matras',3000,'Matras gulung ringan.',null,'/products/matras.png'),
    ('Nesting DS 100','nesting-ds-100','peralatan-masak',10000,'Set alat masak nesting DS 100.',null,'/products/nesting-ds100.png'),
    ('Nesting DS 03','nesting-ds-03','peralatan-masak',12000,'Set alat masak nesting DS 03.',null,null),
    ('Kompor Kotak','kompor-kotak','peralatan-masak',10000,'Kompor portable model kotak.',null,'/products/kompor-kotak.png'),
    ('Gas Portable (Sewa / Tukar / Isi Ulang)','gas-portable','peralatan-masak',7000,'Gas portable, bisa sewa, tukar, atau isi ulang.',null,'/products/gas-portable.png'),
    ('Mug / Gelas','mug-gelas','peralatan-masak',2000,'Mug stainless untuk minum dan makan.',null,null),
    ('Lentera Cas','lentera-cas','lampu-camping',10000,'Lentera camping yang bisa diisi ulang.',null,'/products/lentera-cas.png'),
    ('Headlamp Non Baterai','headlamp','lampu-camping',10000,'Headlamp isi ulang (tanpa baterai).',null,'/products/headlamp.png'),
    ('Meja Outdoor','meja-outdoor','meja-kursi',15000,'Meja lipat outdoor.',null,null),
    ('Kursi Outdoor','kursi-outdoor','meja-kursi',10000,'Kursi lipat outdoor.',null,null),
    ('Flysheet 2x3','flysheet-2x3','lainnya',10000,'Flysheet ukuran 2x3 meter.','2 x 3 m',null),
    ('Tripod','tripod','lainnya',5000,'Tripod untuk kamera atau ponsel.',null,'/products/tripod.png'),
    ('Hydropack','hydropack','lainnya',10000,'Tas minum hydropack.',null,'/products/hydropack.png'),
    ('Jaket Outdoor Biasa','jaket-outdoor-biasa','lainnya',15000,'Jaket outdoor.',null,null),
    ('Jaket Bulang Antarestar','jaket-bulang-antarestar','lainnya',15000,'Jaket bulu Antarestar.',null,null),
    ('Trekking Pole All Size','trekking-pole','lainnya',10000,'Trekking pole bisa diatur ukurannya.',null,null),
    ('Sepatu Size 38-42','sepatu-38-42','lainnya',25000,'Sepatu gunung ukuran 38–42.','38–42',null),
    ('Topi Eiger','topi-eiger','lainnya',5000,'Topi Eiger.',null,'/products/topi-eiger.png')
  ) as t(name, slug, cat, price, descr, size, img)
  loop
    insert into public.products (name, slug, category_id, description, daily_price, total_stock, size_capacity)
    values (r.name, r.slug, (select id from public.categories where slug = r.cat), r.descr, r.price, 3, r.size)
    on conflict (slug) do nothing
    returning id into pid;
    if pid is not null and r.img is not null then
      insert into public.product_images (product_id, image_url, sort_order) values (pid, r.img, 0);
    end if;
    pid := null;
  end loop;
end $$;

-- ---------- JADIKAN AKUN ANDA ADMIN ----------
-- 1) Daftar dulu lewat website, 2) ganti email di bawah, 3) jalankan baris ini di SQL Editor:
-- update public.profiles set role = 'admin' where email = 'EMAIL-ANDA@gmail.com';
