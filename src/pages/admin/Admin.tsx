import { FormEvent, useCallback, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/Auth'
import { useToast } from '../../context/Toast'
import { DEFAULT_BUSINESS, DEFAULT_PAYMENT, useSetting } from '../../lib/data'
import type { BankSetting, Business, Category, PaymentSettings, Payment, Profile, Rental } from '../../lib/types'
import { Confirm, Empty, Field, Skeleton } from '../../components/ui'
import { StatusBadge } from '../customer/Customer'
import { BLOCKING, PAY_STATUS, STATUS, STATUS_KEYS, csvCell, extOf, fmtDate, methodLabel, normalizePayment, rupiah, slugify, todayISO, validateImage } from '../../lib/utils'
import { PickupLine } from '../../components/PickupNotice'
import { ResetPanel, removeProofs } from '../../components/AdminDanger'
import type { NavItem } from '../../components/Shell'

export const adminNav: NavItem[] = [
  { to: '/admin', label: 'Dashboard', end: true }, { to: '/admin/produk', label: 'Manajemen Produk' }, { to: '/admin/kategori', label: 'Kategori' },
  { to: '/admin/pesanan', label: 'Pesanan Penyewaan' }, { to: '/admin/pelanggan', label: 'Data Pelanggan' }, { to: '/admin/pembayaran', label: 'Pembayaran' },
  { to: '/admin/laporan', label: 'Laporan' }, { to: '/admin/pengaturan', label: 'Pengaturan Website' }
]
const H = ({ children }: { children: string }) => <h1 className="mb-5 font-display text-5xl font-extrabold uppercase">{children}</h1>

const fetchRentals = async () => {
  const { data } = await supabase.from('rentals').select('*, rental_items(*, products(name)), profiles(full_name,email,phone)').order('created_at', { ascending: false })
  return (data as Rental[]) ?? []
}

export function AdminDashboard() {
  const [tick, setTick] = useState(0)
  const [s, setS] = useState<{ products: number; units: number; rented: number; customers: number; rentals: Rental[] } | null>(null)
  useEffect(() => { (async () => {
    const [p, c, r] = await Promise.all([supabase.from('products').select('id,total_stock,is_published'), supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer'), fetchRentals()])
    const prods = p.data ?? []
    const rented = r.filter(x => x.status === 'active_rental').flatMap(x => x.rental_items ?? []).reduce((a, i) => a + i.quantity, 0)
    setS({ products: prods.length, units: prods.reduce((a, x) => a + x.total_stock, 0), rented, customers: c.count ?? 0, rentals: r })
  })() }, [tick])
  if (!s) return <div><H>Dashboard</H><Skeleton className="h-64" /></div>
  const n = (f: (r: Rental) => boolean) => s.rentals.filter(f).length
  const cards: [string, number][] = [['Total produk', s.products], ['Unit tersedia (stok − disewa)', s.units - s.rented], ['Unit sedang disewa', s.rented], ['Total pesanan', s.rentals.length],
    ['Menunggu konfirmasi', n(r => r.status === 'pending')], ['Pesanan aktif', n(r => ['confirmed', 'awaiting_payment', 'paid', 'active_rental'].includes(r.status))], ['Pesanan selesai', n(r => r.status === 'completed')], ['Total pelanggan', s.customers]]
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setMonth(d.getMonth() - (5 - i)); return { key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('id-ID', { month: 'short' }) } })
  const data = months.map(m => ({ ...m, count: s.rentals.filter(r => r.created_at.startsWith(m.key) && r.status !== 'cancelled').length }))
  const max = Math.max(1, ...data.map(d => d.count))
  return (
    <div><H>Dashboard</H>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([k, v]) => <div key={k} className="panel p-4"><p className="text-xs text-bone/50">{k}</p><p className="font-display text-5xl font-extrabold text-sun">{v}</p></div>)}</div>
      <div className="panel mt-6 p-5"><h2 className="font-display text-3xl font-bold">Pesanan 6 bulan terakhir</h2>
        <div className="mt-4 flex h-48 items-end gap-3">{data.map(d => <div key={d.key} className="flex flex-1 flex-col items-center gap-2"><span className="text-xs text-bone/60">{d.count}</span><div className="w-full rounded-t-lg bg-gradient-to-t from-pine/40 to-pine transition-all duration-700" style={{ height: `${(d.count / max) * 100}%`, minHeight: 4 }} /><span className="text-xs text-bone/50">{d.label}</span></div>)}</div></div>
      <ResetPanel rpc="admin_reset_transactions" title="Reset semua data transaksi?" buttonText="Reset semua data transaksi" onDone={() => setTick(t => t + 1)}
        description="Menghapus SEMUA pesanan, pembayaran (termasuk foto bukti) dan notifikasi, sehingga dashboard, pembayaran dan laporan kembali kosong. Produk, kategori, pengaturan, dan akun pelanggan tidak ikut terhapus." />
    </div>
  )
}

export function Categories() {
  const toast = useToast(); const [rows, setRows] = useState<Category[] | null>(null); const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [del, setDel] = useState<Category | null>(null)
  const load = useCallback(async () => { const { data } = await supabase.from('categories').select('*').order('name'); setRows((data as Category[]) ?? []) }, [])
  useEffect(() => { load() }, [load])
  const add = async (e: FormEvent) => { e.preventDefault(); const { error } = await supabase.from('categories').insert({ name: name.trim(), slug: slugify(name), description: desc || null }); if (error) return toast(error.message, 'err'); setName(''); setDesc(''); load(); toast('Kategori ditambahkan') }
  return (
    <div><H>Kategori</H>
      <form onSubmit={add} className="panel mb-5 grid gap-3 p-4 sm:grid-cols-[1fr_2fr_auto]"><input className="input" required placeholder="Nama kategori" value={name} onChange={e => setName(e.target.value)} /><input className="input" placeholder="Deskripsi" value={desc} onChange={e => setDesc(e.target.value)} /><button className="btn-primary">Tambah</button></form>
      {!rows ? <Skeleton className="h-40" /> : <div className="panel divide-y divide-white/5">{rows.map(c => <div key={c.id} className="flex items-center justify-between gap-3 p-4"><div><p className="font-semibold">{c.name}</p><p className="text-xs text-bone/50">{c.description}</p></div><button className="btn-ghost btn-sm text-red-300" onClick={() => setDel(c)}>Hapus</button></div>)}</div>}
      <Confirm open={!!del} title="Hapus kategori?" message="Produk di kategori ini akan menjadi tanpa kategori." onClose={() => setDel(null)} onYes={async () => { const { error } = await supabase.from('categories').delete().eq('id', del!.id); error ? toast(error.message, 'err') : (toast('Kategori dihapus'), load()) }} />
    </div>
  )
}

const ProofLink = ({ path }: { path: string | null }) => {
  const toast = useToast()
  if (!path) return <span className="text-xs text-bone/40">Tanpa bukti</span>
  return <button className="text-xs font-semibold text-pine underline" onClick={async () => { const { data, error } = await supabase.storage.from('payment-proofs').createSignedUrl(path, 300); error ? toast(error.message, 'err') : window.open(data.signedUrl, '_blank') }}>Lihat bukti</button>
}

export function AdminRentals() {
  const toast = useToast(); const [rows, setRows] = useState<Rental[] | null>(null); const [pays, setPays] = useState<Payment[]>([]); const [flt, setFlt] = useState(''); const [open, setOpen] = useState<string | null>(null); const [delR, setDelR] = useState<Rental | null>(null)
  const load = useCallback(async () => { setRows(await fetchRentals()); const { data } = await supabase.from('payments').select('*').order('created_at', { ascending: false }); setPays((data as Payment[]) ?? []) }, [])
  useEffect(() => { load() }, [load])
  const setStatus = async (r: Rental, status: string) => { const { error } = await supabase.from('rentals').update({ status }).eq('id', r.id); error ? toast(error.message, 'err') : (toast('Status diperbarui'), load()) }
  const list = rows?.filter(r => !flt || r.status === flt)
  return (
    <div><H>Pesanan Penyewaan</H>
      <select className="input mb-4 w-60" value={flt} onChange={e => setFlt(e.target.value)} aria-label="Filter status"><option value="">Semua status</option>{STATUS_KEYS.map(k => <option key={k} value={k}>{STATUS[k].label}</option>)}</select>
      {!list ? <Skeleton className="h-48" /> : list.length === 0 ? <Empty title="Belum ada pesanan" /> : <div className="space-y-3">{list.map(r => (
        <div key={r.id} className="panel p-4">
          <button className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setOpen(open === r.id ? null : r.id)}>
            <div><p className="font-semibold">{r.rental_code} · {r.profiles?.full_name}</p><p className="text-xs text-bone/50">{fmtDate(r.start_date)} → {fmtDate(r.end_date)}</p><PickupLine at={r.pickup_at} className="mt-0.5" /></div>
            <div className="flex items-center gap-3"><b className="text-sun">{rupiah(r.total_price)}</b><StatusBadge s={r.status} /></div>
          </button>
          {open === r.id && <div className="pop mt-4 space-y-3 border-t border-white/10 pt-4 text-sm">
            <p className="text-bone/70">Kontak: {r.profiles?.email} {r.profiles?.phone && `· ${r.profiles.phone}`}</p>
            <ul>{r.rental_items?.map(i => <li key={i.id}>{i.quantity}× {i.products?.name} — {rupiah(i.subtotal)}</li>)}</ul>
            {r.notes && <p className="text-bone/60">Catatan: {r.notes}</p>}
            {pays.filter(p => p.rental_id === r.id).map(p => <p key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-fern p-2">Pembayaran {rupiah(p.amount)} ({p.payment_method}) · {p.payment_status} <ProofLink path={p.proof_image} /></p>)}
            <Field label="Ubah status pesanan"><select className="input max-w-xs" value={r.status} onChange={e => setStatus(r, e.target.value)}>{STATUS_KEYS.map(k => <option key={k} value={k}>{STATUS[k].label}</option>)}</select></Field>
            <button type="button" className="btn-ghost btn-sm text-red-300" onClick={() => setDelR(r)}>Hapus pesanan ini</button>
          </div>}
        </div>))}</div>}
      <Confirm open={!!delR} title="Hapus pesanan?" message={`Pesanan ${delR?.rental_code ?? ''} beserta pembayaran dan foto buktinya akan dihapus permanen.`} onClose={() => setDelR(null)}
        onYes={async () => { const { data, error } = await supabase.rpc('admin_delete_rental', { p_id: delR!.id }); if (error) return toast(error.message, 'err'); await removeProofs(data as string[] | null); toast('Pesanan dihapus'); load() }} />
      <ResetPanel rpc="admin_reset_transactions" title="Reset semua pesanan & pembayaran?" buttonText="Reset semua pesanan & pembayaran" onDone={load}
        description="Menghapus SEMUA pesanan, pembayaran (termasuk foto bukti) dan notifikasi. Produk, kategori, pengaturan, dan akun pelanggan tidak ikut terhapus." />
    </div>
  )
}

export function Customers() {
  const [rows, setRows] = useState<Profile[] | null>(null)
  useEffect(() => { supabase.from('profiles').select('*').order('created_at', { ascending: false }).then(({ data }) => setRows((data as Profile[]) ?? [])) }, [])
  return (
    <div><H>Data Pelanggan</H>
      {!rows ? <Skeleton className="h-48" /> : <div className="panel overflow-x-auto"><table className="w-full min-w-[640px]"><thead className="border-b border-white/10"><tr><th className="th">Nama</th><th className="th">Email</th><th className="th">Telepon</th><th className="th">Role</th><th className="th">Bergabung</th></tr></thead>
        <tbody className="divide-y divide-white/5">{rows.map(p => <tr key={p.id}><td className="td font-semibold">{p.full_name || '—'}</td><td className="td">{p.email}</td><td className="td">{p.phone ?? '—'}</td><td className="td"><span className={`badge ${p.role === 'admin' ? 'bg-sun/20 text-sun' : 'bg-white/10'}`}>{p.role}</span></td><td className="td">{fmtDate(p.created_at)}</td></tr>)}</tbody></table></div>}
      <p className="mt-3 text-xs text-bone/50">Role admin hanya dapat diubah lewat SQL Editor Supabase demi keamanan.</p>
    </div>
  )
}

const PAY_FILTERS = ['ALL', 'BRI', 'BCA', 'BNI', 'QRIS', 'CASH']
const STATUS_FILTERS: [string, string][] = [['all', 'Semua status'], ['pending', 'Pending'], ['paid', 'Terverifikasi'], ['rejected', 'Ditolak']]

export function AdminPayments() {
  const toast = useToast(); const { session } = useAuth(); const [rows, setRows] = useState<Payment[] | null>(null)
  const [fm, setFm] = useState('ALL'); const [fs, setFs] = useState('all'); const [delP, setDelP] = useState<Payment | null>(null)
  const load = useCallback(async () => { const { data } = await supabase.from('payments').select('*, rentals(rental_code, pickup_at), profiles!payments_user_id_fkey(full_name)').order('created_at', { ascending: false }); setRows((data as Payment[]) ?? []) }, [])
  useEffect(() => { load() }, [load])
  const set = async (p: Payment, payment_status: string) => { const { error } = await supabase.from('payments').update({ payment_status, verified_by: session!.user.id }).eq('id', p.id); error ? toast(error.message, 'err') : (toast('Status pembayaran diperbarui'), load()) }

  const byMethod = (rows ?? []).filter(p => fm === 'ALL' || p.payment_method.toUpperCase() === fm)
  const shown = byMethod.filter(p => fs === 'all' || p.payment_status === fs)
  const total = (st: string) => byMethod.filter(p => p.payment_status === st).reduce((a, p) => a + p.amount, 0)
  const count = (st: string) => byMethod.filter(p => p.payment_status === st).length

  const exportCsv = () => {
    if (shown.length === 0) return toast('Tidak ada data untuk diekspor', 'err')
    const head = ['Tanggal', 'Kode Pesanan', 'Pelanggan', 'Metode', 'Nominal (Rp)', 'Status', 'Bukti']
    const body = shown.map(p => [fmtDate(p.created_at), p.rentals?.rental_code, p.profiles?.full_name, methodLabel(p.payment_method), p.amount, PAY_STATUS[p.payment_status]?.label ?? p.payment_status, p.proof_image ? 'Ada' : 'Tanpa bukti'])
    const csv = [head, ...body].map(r => r.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a'); a.href = url; a.download = `rekap-pembayaran-${todayISO()}.csv`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const chip = (active: boolean) => (active ? 'btn-primary btn-sm' : 'btn-ghost btn-sm')
  return (
    <div><H>Pembayaran</H>
      {!rows ? <Skeleton className="h-48" /> : (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <div className="panel p-4"><p className="text-xs uppercase tracking-wider text-yellow-300">Pending · {count('pending')} transaksi</p><p className="font-display text-4xl font-extrabold">{rupiah(total('pending'))}</p></div>
            <div className="panel p-4"><p className="text-xs uppercase tracking-wider text-emerald-300">Terverifikasi · {count('paid')} transaksi</p><p className="font-display text-4xl font-extrabold">{rupiah(total('paid'))}</p></div>
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {PAY_FILTERS.map(f => <button key={f} className={chip(fm === f)} onClick={() => setFm(f)}>{f === 'ALL' ? 'Semua' : f === 'CASH' ? 'Cash' : f}</button>)}
          </div>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            {STATUS_FILTERS.map(([k, l]) => <button key={k} className={chip(fs === k)} onClick={() => setFs(k)}>{l}</button>)}
            <button className="btn-ghost btn-sm ml-auto gap-1" onClick={exportCsv}><Download size={14} />Export CSV ({shown.length})</button>
          </div>
          {shown.length === 0 ? <Empty title="Belum ada pembayaran" hint={rows.length ? 'Tidak ada data untuk filter ini.' : undefined} /> : <div className="space-y-3">{shown.map(p => (
            <div key={p.id} className="panel flex flex-wrap items-center justify-between gap-3 p-4">
              <div><p className="font-semibold">{p.rentals?.rental_code} · {p.profiles?.full_name}</p><p className="text-sm text-bone/60">{rupiah(p.amount)} · {methodLabel(p.payment_method)} · {fmtDate(p.created_at)}</p><ProofLink path={p.proof_image} /><PickupLine at={p.rentals?.pickup_at} className="mt-1" /></div>
              <div className="flex items-center gap-2"><span className={`badge ${PAY_STATUS[p.payment_status]?.cls}`}>{PAY_STATUS[p.payment_status]?.label ?? p.payment_status}</span>
                {p.payment_status !== 'paid' && <button className="btn-primary btn-sm" onClick={() => set(p, 'paid')}>Verifikasi</button>}
                {p.payment_status === 'pending' && <button className="btn-ghost btn-sm text-red-300" onClick={() => set(p, 'rejected')}>Tolak</button>}
                <button className="btn-ghost btn-sm text-red-300" onClick={() => setDelP(p)}>Hapus</button></div>
            </div>))}</div>}
          <Confirm open={!!delP} title="Hapus pembayaran?" message={`Pembayaran ${delP ? rupiah(delP.amount) : ''} untuk pesanan ${delP?.rentals?.rental_code ?? ''} beserta foto buktinya akan dihapus permanen. Status pesanan tidak berubah.`} onClose={() => setDelP(null)}
            onYes={async () => { const { data, error } = await supabase.rpc('admin_delete_payment', { p_id: delP!.id }); if (error) return toast(error.message, 'err'); await removeProofs(data as string | null); toast('Pembayaran dihapus'); load() }} />
          <ResetPanel rpc="admin_reset_payments" title="Reset semua pembayaran?" buttonText="Reset semua pembayaran" onDone={load}
            description="Menghapus SEMUA catatan pembayaran beserta foto buktinya. Pesanan tetap ada dan statusnya tidak berubah." />
        </>
      )}
    </div>
  )
}

export function Reports() {
  const [rows, setRows] = useState<Rental[] | null>(null); const [tick, setTick] = useState(0)
  useEffect(() => { fetchRentals().then(setRows) }, [tick])
  if (!rows) return <div><H>Laporan</H><Skeleton className="h-48" /></div>
  const earned = rows.filter(r => ['paid', 'active_rental', 'returned', 'completed'].includes(r.status))
  const byMonth: Record<string, number> = {}; earned.forEach(r => { const k = r.start_date.slice(0, 7); byMonth[k] = (byMonth[k] ?? 0) + r.total_price })
  const top: Record<string, number> = {}; rows.filter(r => r.status !== 'cancelled').forEach(r => r.rental_items?.forEach(i => { const n = i.products?.name ?? '?'; top[n] = (top[n] ?? 0) + i.quantity }))
  const csv = () => {
    const lines = [['kode', 'pelanggan', 'mulai', 'selesai', 'status', 'total'], ...rows.map(r => [r.rental_code, r.profiles?.full_name ?? '', r.start_date, r.end_date, r.status, String(r.total_price)])]
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.map(l => l.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'laporan-west-trek.csv'; a.click()
  }
  return (
    <div><div className="flex items-start justify-between"><H>Laporan</H><button className="btn-ghost btn-sm" onClick={csv}>Unduh CSV</button></div>
      <div className="panel mb-5 p-5"><p className="text-xs text-bone/50">Pendapatan (pesanan paid / aktif / selesai)</p><p className="font-display text-5xl font-extrabold text-sun">{rupiah(earned.reduce((a, r) => a + r.total_price, 0))}</p></div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="panel p-5"><h2 className="font-display text-2xl font-bold">Per bulan</h2><ul className="mt-3 space-y-2 text-sm">{Object.entries(byMonth).sort().reverse().map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><b>{rupiah(v)}</b></li>)}{!Object.keys(byMonth).length && <li className="text-bone/50">Belum ada data</li>}</ul></div>
        <div className="panel p-5"><h2 className="font-display text-2xl font-bold">Produk terlaris</h2><ul className="mt-3 space-y-2 text-sm">{Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => <li key={k} className="flex justify-between"><span>{k}</span><b>{v} unit</b></li>)}{!Object.keys(top).length && <li className="text-bone/50">Belum ada data</li>}</ul></div>
      </div>
      <ResetPanel rpc="admin_reset_transactions" title="Reset semua data laporan?" buttonText="Reset semua data laporan" onDone={() => setTick(t => t + 1)}
        description="Menghapus SEMUA pesanan, pembayaran (termasuk foto bukti) dan notifikasi, sehingga laporan kembali kosong. Produk, kategori, pengaturan, dan akun pelanggan tidak ikut terhapus." />
    </div>
  )
}

export function SettingsPage() {
  const toast = useToast()
  const [b0] = useSetting<Business>('business', DEFAULT_BUSINESS); const [p0] = useSetting<PaymentSettings>('payment', DEFAULT_PAYMENT)
  const [b, setB] = useState<Business>(DEFAULT_BUSINESS); const [p, setP] = useState<PaymentSettings>(DEFAULT_PAYMENT)
  useEffect(() => setB(b0), [b0]); useEffect(() => setP(normalizePayment(p0)), [p0])
  const save = async (key: string, value: unknown) => { const { error } = await supabase.from('settings').upsert({ key, value, updated_at: new Date().toISOString() }); error ? toast(error.message, 'err') : toast('Pengaturan disimpan') }
  const upload = async (file: File, folder: string) => {
    const v = validateImage(file); if (v) { toast(v, 'err'); return null }
    const path = `${folder}/${crypto.randomUUID()}.${extOf(file)}`
    const { error } = await supabase.storage.from('payment-qris').upload(path, file, { contentType: file.type })
    if (error) { toast(error.message, 'err'); return null }
    toast('Gambar QRIS diunggah. Klik "Simpan pembayaran" untuk menyimpan.')
    return supabase.storage.from('payment-qris').getPublicUrl(path).data.publicUrl
  }
  const savePay = () => {
    const bad = p.banks.find(x => x.enabled && !x.account_number.trim())
    if (bad) return toast(`Isi nomor rekening ${bad.code} atau nonaktifkan banknya`, 'err')
    if (p.dp_percent < 0 || p.dp_percent > 100) return toast('Persentase DP harus 0–100', 'err')
    save('payment', p)
  }
  const bf = (k: keyof Business, label: string, hint?: string) => <Field label={label} hint={hint}><input className="input" value={b[k]} onChange={e => setB({ ...b, [k]: e.target.value })} /></Field>
  return (
    <div className="space-y-6"><H>Pengaturan Website</H>
      <form className="panel grid gap-4 p-5 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); save('business', b) }}>
        <h2 className="font-display text-3xl font-bold sm:col-span-2">Informasi bisnis</h2>
        {bf('name', 'Nama bisnis')}{bf('tagline', 'Tagline')}{bf('address', 'Alamat')}{bf('phone', 'Telepon tampilan')}
        {bf('whatsapp', 'Nomor WhatsApp (format 62…)', 'mis. 6288215581561')}{bf('instagram', 'Instagram (tanpa @)')}
        {bf('maps_url', 'Link Google Maps')}{bf('map_query', 'Kata kunci peta', 'Dipakai untuk menampilkan peta; ganti dengan alamat lengkap agar tepat')}
        <div className="sm:col-span-2"><button className="btn-primary">Simpan informasi bisnis</button></div>
      </form>
      <form className="panel space-y-5 p-5" onSubmit={e => { e.preventDefault(); savePay() }}>
        <h2 className="font-display text-3xl font-bold">Pembayaran: bank & QRIS</h2>
        <Field label="Persentase DP"><input className="input max-w-[8rem]" type="number" min={0} max={100} value={p.dp_percent} onChange={e => setP({ ...p, dp_percent: Number(e.target.value) })} /></Field>

        <div className="space-y-3 rounded-xl bg-fern p-4">
          <h3 className="font-semibold">QRIS utama</h3>
          <Field label="Nama merchant QRIS" hint="Contoh: WEST TREK"><input className="input" value={p.qris_merchant_name} onChange={e => setP({ ...p, qris_merchant_name: e.target.value })} /></Field>
          <Field label="Gambar QRIS utama" hint="JPG/PNG/WebP, maks. 3 MB. Dipakai pembeli untuk QRIS dan semua bank yang memakai QRIS bersama."><input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; const u = await upload(f, 'main'); if (u) setP(prev => ({ ...prev, qris_image_url: u })); e.target.value = '' }} /></Field>
          {p.qris_image_url ? <div className="flex items-end gap-3"><img src={p.qris_image_url} alt="QRIS utama" className="max-h-48 rounded-lg bg-white p-2" /><button type="button" className="btn-ghost btn-sm text-red-300" onClick={() => setP({ ...p, qris_image_url: '' })}>Hapus gambar</button></div> : <p className="text-xs text-bone/50">Belum ada gambar QRIS.</p>}
        </div>

        {p.banks.map((bk, i) => {
          const upd = (patch: Partial<BankSetting>) => { const nb = [...p.banks]; nb[i] = { ...bk, ...patch }; setP({ ...p, banks: nb }) }
          return (
            <div key={bk.code} className="space-y-3 rounded-xl bg-fern p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3"><span className="flex h-10 w-20 items-center justify-center rounded-lg bg-white p-1"><img src={bk.logo} alt={bk.label} className="max-h-full max-w-full object-contain" /></span><span className="font-semibold">{bk.label}</span></div>
                <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={bk.enabled} onChange={e => upd({ enabled: e.target.checked })} />Aktif</label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nomor rekening"><input className="input" inputMode="numeric" value={bk.account_number} onChange={e => upd({ account_number: e.target.value })} placeholder="mis. 1234567890" /></Field>
                <Field label="Atas nama"><input className="input" value={bk.account_holder} onChange={e => upd({ account_holder: e.target.value })} /></Field>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" checked={bk.use_shared_qris} onChange={e => upd({ use_shared_qris: e.target.checked })} />Pakai QRIS utama bersama</label>
              {!bk.use_shared_qris && (
                <Field label={`QRIS khusus ${bk.code}`} hint="Jika tidak diunggah, QRIS utama tetap dipakai.">
                  <input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const f = e.target.files?.[0]; if (!f) return; const u = await upload(f, bk.code.toLowerCase()); if (u) upd({ qris_image_url: u }); e.target.value = '' }} />
                  {bk.qris_image_url && <img src={bk.qris_image_url} alt={`QRIS ${bk.code}`} className="mt-2 max-h-40 rounded-lg bg-white p-2" />}
                </Field>
              )}
            </div>
          )
        })}
        <button className="btn-primary">Simpan pembayaran</button>
      </form>
    </div>
  )
}
export { BLOCKING }
