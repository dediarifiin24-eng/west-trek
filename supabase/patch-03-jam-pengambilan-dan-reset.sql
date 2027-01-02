-- =====================================================================
-- WEST TREK — PATCH 03: jam pengambilan barang + hapus / reset data (admin)
-- Jalankan SEKALI di Supabase > SQL Editor, SETELAH patch-01 dan patch-02.
-- Aman dijalankan ulang. Tidak menghapus data apa pun.
-- =====================================================================

-- 1) Jam pengambilan barang = waktu pemesanan + 3 jam (diisi otomatis oleh database)
alter table public.rentals add column if not exists pickup_at timestamptz;
update public.rentals set pickup_at = created_at + interval '3 hours' where pickup_at is null;   -- pesanan lama ikut terisi
alter table public.rentals alter column pickup_at set default (now() + interval '3 hours');
alter table public.rentals alter column pickup_at set not null;

-- 2) Admin boleh menghapus file bukti pembayaran di penyimpanan
drop policy if exists "proof admin delete" on storage.objects;
create policy "proof admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin());

-- 3) Hapus satu pembayaran (hanya admin). Mengembalikan nama file bukti agar bisa ikut dihapus.
create or replace function public.admin_delete_payment(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_path text;
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh menghapus data'; end if;
  delete from public.payments where id = p_id returning proof_image into v_path;
  if not found then raise exception 'Pembayaran tidak ditemukan'; end if;
  return v_path;
end $$;

-- 4) Hapus satu pesanan beserta item & pembayarannya (hanya admin)
create or replace function public.admin_delete_rental(p_id uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare v_paths text[];
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh menghapus data'; end if;
  select coalesce(array_agg(proof_image) filter (where proof_image is not null), '{}') into v_paths
    from public.payments where rental_id = p_id;
  delete from public.rentals where id = p_id;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  return v_paths;
end $$;

-- 5) Reset semua pembayaran (pesanan tetap ada). Wajib mengirim kata RESET.
create or replace function public.admin_reset_payments(p_confirm text) returns text[]
language plpgsql security definer set search_path = public as $$
declare v_paths text[];
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh mereset data'; end if;
  if p_confirm is distinct from 'RESET' then raise exception 'Konfirmasi RESET diperlukan'; end if;
  select coalesce(array_agg(proof_image) filter (where proof_image is not null), '{}') into v_paths from public.payments;
  delete from public.payments where id is not null;
  return v_paths;
end $$;

-- 6) Reset semua transaksi: pesanan + item + pembayaran + notifikasi (produk, kategori, pengaturan, akun TIDAK dihapus)
create or replace function public.admin_reset_transactions(p_confirm text) returns text[]
language plpgsql security definer set search_path = public as $$
declare v_paths text[];
begin
  if not public.is_admin() then raise exception 'Hanya admin yang boleh mereset data'; end if;
  if p_confirm is distinct from 'RESET' then raise exception 'Konfirmasi RESET diperlukan'; end if;
  select coalesce(array_agg(proof_image) filter (where proof_image is not null), '{}') into v_paths from public.payments;
  delete from public.rentals where id is not null;          -- item & pembayaran ikut terhapus otomatis
  delete from public.notifications where id is not null;
  return v_paths;
end $$;

-- 7) Fungsi ini hanya bisa dipanggil oleh yang sudah login (dan di dalamnya tetap dicek: harus admin)
revoke execute on function public.admin_delete_payment(uuid)      from public, anon;
revoke execute on function public.admin_delete_rental(uuid)       from public, anon;
revoke execute on function public.admin_reset_payments(text)      from public, anon;
revoke execute on function public.admin_reset_transactions(text)  from public, anon;
grant  execute on function public.admin_delete_payment(uuid)      to authenticated;
grant  execute on function public.admin_delete_rental(uuid)       to authenticated;
grant  execute on function public.admin_reset_payments(text)      to authenticated;
grant  execute on function public.admin_reset_transactions(text)  to authenticated;
