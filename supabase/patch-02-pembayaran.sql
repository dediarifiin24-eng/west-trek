-- =====================================================================
-- WEST TREK — PATCH 02: PEMBAYARAN BANK (BRI, BCA, BNI), QRIS, CASH
-- Jalankan SEKALI di Supabase SQL Editor, SETELAH migration.sql
-- dan patch-01-keamanan.sql. Aman dijalankan ulang.
-- =====================================================================

-- 1) Tabel payments: izinkan metode BRI, BCA, BNI, QRIS, CASH
--    (data lama 'transfer'/'qris'/'cash' diubah ke huruf besar; 'TRANSFER' tetap diizinkan untuk data lama)
alter table public.payments drop constraint if exists payments_payment_method_check;
update public.payments set payment_method = upper(payment_method) where payment_method <> upper(payment_method);
alter table public.payments add constraint payments_payment_method_check
  check (payment_method in ('BRI','BCA','BNI','QRIS','CASH','TRANSFER'));

-- 2) Pembeli yang memilih bank/QRIS wajib menyertakan bukti di folder miliknya sendiri
drop policy if exists payments_insert on public.payments;
create policy payments_insert on public.payments for insert with check (
  user_id = auth.uid() and payment_status = 'pending'
  and (payment_method = 'CASH' or proof_image like (auth.uid()::text || '/%'))
  and exists (select 1 from public.rentals r where r.id = rental_id and r.user_id = auth.uid()
              and r.status not in ('cancelled','completed')));

-- 3) Pengaturan pembayaran (settings, key = 'payment'): tambah QRIS & daftar bank tanpa menghapus data lama
insert into public.settings (key, value) values ('payment', '{"dp_percent":50}') on conflict (key) do nothing;

update public.settings
set value = value || jsonb_build_object(
      'qris_image_url',    coalesce(value->>'qris_image_url', ''),
      'qris_merchant_name', coalesce(value->>'qris_merchant_name', 'WEST TREK'),
      'banks', coalesce(value->'banks', '[
        {"code":"BRI","label":"Bank BRI","logo":"/banks/bri.png","account_number":"","account_holder":"","use_shared_qris":true,"qris_image_url":"","enabled":false},
        {"code":"BCA","label":"Bank BCA","logo":"/banks/bca.png","account_number":"","account_holder":"","use_shared_qris":true,"qris_image_url":"","enabled":false},
        {"code":"BNI","label":"Bank BNI","logo":"/banks/bni.png","account_number":"","account_holder":"","use_shared_qris":true,"qris_image_url":"","enabled":false}
      ]'::jsonb)),
    updated_at = now()
where key = 'payment';

-- 4) Storage: bucket publik "payment-qris" (semua orang boleh melihat, hanya admin yang boleh upload/ubah/hapus)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-qris', 'payment-qris', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "qris public read"   on storage.objects;
drop policy if exists "qris admin insert"  on storage.objects;
drop policy if exists "qris admin update"  on storage.objects;
drop policy if exists "qris admin delete"  on storage.objects;
create policy "qris public read"  on storage.objects for select using (bucket_id = 'payment-qris');
create policy "qris admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'payment-qris' and public.is_admin());
create policy "qris admin update" on storage.objects for update to authenticated using (bucket_id = 'payment-qris' and public.is_admin());
create policy "qris admin delete" on storage.objects for delete to authenticated using (bucket_id = 'payment-qris' and public.is_admin());
