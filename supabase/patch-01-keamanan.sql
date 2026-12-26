-- =====================================================================
-- WEST TREK — PATCH KEAMANAN 01 (jalankan SEKALI di Supabase SQL Editor,
-- SETELAH migration.sql). Aman dijalankan ulang.
-- =====================================================================

-- 1) Pembeli tidak boleh mengubah role maupun email di tabel profiles
create or replace function public.protect_role() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if new.role is distinct from old.role then
      raise exception 'Role tidak boleh diubah dari aplikasi';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Email tidak boleh diubah dari profil';
    end if;
  end if;
  return new;
end $$;

-- 2) Notifikasi: pembeli hanya boleh menandai "sudah dibaca", bukan mengubah isi
create or replace function public.protect_notification() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.user_id is distinct from old.user_id
     or new.title is distinct from old.title
     or new.message is distinct from old.message
     or new.created_at is distinct from old.created_at then
    raise exception 'Notifikasi hanya boleh ditandai sudah dibaca';
  end if;
  return new;
end $$;
drop trigger if exists notifications_protect on public.notifications;
create trigger notifications_protect before update on public.notifications
  for each row execute function public.protect_notification();

-- 3) Fungsi pemesanan hanya untuk user yang sudah login (bukan pengunjung anonim)
revoke execute on function public.create_rental(jsonb, date, date, text) from public, anon;
revoke execute on function public.cancel_rental(uuid) from public, anon;
grant  execute on function public.create_rental(jsonb, date, date, text) to authenticated;
grant  execute on function public.cancel_rental(uuid) to authenticated;

-- 4) Kunci search_path fungsi lain (menghilangkan peringatan keamanan Supabase)
alter function public.touch_updated_at() set search_path = public;
alter function public.calc_price(int, int, int) set search_path = public;
