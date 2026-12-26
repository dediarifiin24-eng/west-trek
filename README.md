# WEST TREK — Website Rental Perlengkapan Camping

React + TypeScript + Vite + Tailwind + Supabase (Auth, PostgreSQL, Storage). Deploy: Vercel.

## 1. Jalankan database (Supabase)
1. Buat project di https://supabase.com
2. Buka **SQL Editor** → paste seluruh isi `supabase/migration.sql` → **Run**.
   (membuat tabel, RLS, fungsi anti-bentrok stok, bucket foto, kategori & 29 produk awal dari brosur)
3. Jalankan berurutan `supabase/patch-01-keamanan.sql` lalu `supabase/patch-02-pembayaran.sql` (SQL Editor → paste → Run).
4. **Project Settings → API Keys**: salin *Project URL* dan *Publishable key* (`sb_publishable_...`). Jangan pakai Secret key.

## 2. Jalankan di komputer
```
cp .env.example .env     # isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev
```

## 3. Jadikan akun Anda Admin
Daftar dulu lewat website, lalu jalankan di SQL Editor:
```
update public.profiles set role = 'admin' where email = 'EMAIL-ANDA@gmail.com';
```
Role tidak bisa diubah dari browser (dijaga trigger + RLS).

## 4. Login Google
1. Google Cloud Console → APIs & Services → Credentials → **OAuth client ID (Web)**.
2. *Authorized redirect URI*: `https://<project-ref>.supabase.co/auth/v1/callback`
3. Supabase → Authentication → Providers → **Google** → isi Client ID & Secret → Enable.
4. Supabase → Authentication → URL Configuration: *Site URL* = domain Vercel Anda;
   tambahkan `http://localhost:5173/**` dan `https://domain-anda.vercel.app/**` ke *Redirect URLs*.

## 5. Email (verifikasi & reset password)
Aktif otomatis di Supabase Auth. Untuk produksi, atur SMTP sendiri (Authentication → SMTP Settings)
karena email bawaan Supabase dibatasi jumlahnya.

## 6. Deploy ke Vercel
Import repo → Framework: Vite → tambahkan Environment Variables yang sama dengan `.env` → Deploy.
`vercel.json` sudah menangani routing SPA.

## Catatan
- Stok tersedia dihitung per tanggal oleh fungsi `available_qty` dan dikunci saat pemesanan (`create_rental`).
- Pembayaran manual (transfer/QRIS/cash + bukti). Belum ada payment gateway; skema `payments` siap untuk Midtrans/Xendit.
- Stok awal seed = 3 unit per produk (placeholder) — sesuaikan di Admin → Produk.
- Foto produk seed memakai file di `public/products`; produk tanpa foto bisa ditambah fotonya dari Admin.
