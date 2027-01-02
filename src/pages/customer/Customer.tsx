import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { Banknote, Copy, QrCode } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/Auth'
import { useToast } from '../../context/Toast'
import { useSetting, DEFAULT_PAYMENT } from '../../lib/data'
import type { Notification, Payment, PaymentSettings, Rental } from '../../lib/types'
import { Confirm, Empty, Field, JaminanNotice, Modal, Skeleton } from '../../components/ui'
import { PAY_STATUS, STATUS, extOf, fmtDate, methodLabel, normalizePayment, qrisFor, rentalTitle, rupiah, validateImage } from '../../lib/utils'
import { PickupBox, PickupLine } from '../../components/PickupNotice'
import type { NavItem } from '../../components/Shell'

export const customerNav: NavItem[] = [
  { to: '/akun', label: 'Dashboard', end: true }, { to: '/akun/profil', label: 'Profil' }, { to: '/produk', label: 'Katalog Produk' },
  { to: '/akun/pesanan', label: 'Pesanan Saya' }, { to: '/akun/riwayat', label: 'Riwayat Penyewaan' },
  { to: '/akun/pembayaran', label: 'Pembayaran' }, { to: '/akun/notifikasi', label: 'Notifikasi' }
]

export const StatusBadge = ({ s }: { s: string }) => <span className={`badge ${STATUS[s]?.cls}`}>{STATUS[s]?.label ?? s}</span>
const H = ({ children }: { children: string }) => <h1 className="mb-5 font-display text-5xl font-extrabold uppercase">{children}</h1>

function useMyRentals() {
  const { session } = useAuth()
  const [rows, setRows] = useState<Rental[] | null>(null)
  const load = useCallback(async () => {
    if (!session) return
    const { data } = await supabase.from('rentals').select('*, rental_items(*, products(name))').eq('user_id', session.user.id).order('created_at', { ascending: false })
    setRows((data as Rental[]) ?? [])
  }, [session])
  useEffect(() => { load() }, [load])
  return { rows, load }
}

export function CustomerDashboard() {
  const { profile } = useAuth(); const { rows } = useMyRentals()
  const c = (f: (r: Rental) => boolean) => rows?.filter(f).length ?? 0
  const cards = [
    ['Total pesanan', c(() => true)], ['Menunggu konfirmasi', c(r => r.status === 'pending')],
    ['Pesanan aktif', c(r => ['confirmed', 'awaiting_payment', 'paid', 'active_rental'].includes(r.status))], ['Selesai', c(r => r.status === 'completed')]
  ]
  return (
    <div>
      <H>{`Halo, ${profile?.full_name?.split(' ')[0] || 'Petualang'}`}</H>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([k, v]) => <div key={k as string} className="panel p-4"><p className="text-xs text-bone/50">{k}</p><p className="font-display text-5xl font-extrabold text-sun">{rows ? v : '–'}</p></div>)}
      </div>
      <h2 className="mb-3 mt-8 font-display text-3xl font-bold">Pesanan terbaru</h2>
      {!rows ? <Skeleton className="h-32" /> : rows.length === 0 ? <Empty title="Belum ada pesanan" hint="Pilih perlengkapan dan ajukan penyewaan pertamamu." action={<Link to="/produk" className="btn-primary mt-2">Lihat katalog</Link>} />
        : <div className="space-y-3">{rows.slice(0, 3).map(r => <OrderCard key={r.id} r={r} />)}</div>}
    </div>
  )
}

function OrderCard({ r, onCancel }: { r: Rental; onCancel?: (r: Rental) => void }) {
  return (
    <div className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><p className="font-semibold">{rentalTitle(r)}</p><p className="text-xs text-bone/50">{r.rental_code} · Diajukan {fmtDate(r.created_at)}</p></div>
        <StatusBadge s={r.status} />
      </div>
      <ul className="mt-3 space-y-1 text-sm text-bone/80">{r.rental_items?.map(i => <li key={i.id}>{i.quantity}× {i.products?.name} <span className="text-bone/40">· {rupiah(i.subtotal)}</span></li>)}</ul>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-white/10 pt-3 text-sm">
        <p className="text-bone/60">Ambil <b className="text-bone">{fmtDate(r.start_date)}</b> · Kembali <b className="text-bone">{fmtDate(r.end_date)}</b></p>
        <p className="font-display text-2xl font-bold text-sun">{rupiah(r.total_price)}</p>
      </div>
      {r.notes && <p className="mt-2 text-xs text-bone/50">Catatan: {r.notes}</p>}
      {!['cancelled', 'returned', 'completed'].includes(r.status) && <PickupLine at={r.pickup_at} className="mt-2" />}
      {r.status === 'paid' && <JaminanNotice className="mt-3" />}
      <div className="mt-3 flex gap-2">
        {['confirmed', 'awaiting_payment', 'pending'].includes(r.status) && <Link to="/akun/pembayaran" className="btn-primary btn-sm">Bayar / unggah bukti</Link>}
        {onCancel && ['pending', 'confirmed', 'awaiting_payment'].includes(r.status) && <button className="btn-ghost btn-sm text-red-300" onClick={() => onCancel(r)}>Batalkan</button>}
      </div>
    </div>
  )
}

export function Orders({ history }: { history?: boolean }) {
  const { rows, load } = useMyRentals(); const toast = useToast(); const [target, setTarget] = useState<Rental | null>(null)
  const done = ['returned', 'completed', 'cancelled']
  const list = rows?.filter(r => (history ? done.includes(r.status) : !done.includes(r.status)))
  return (
    <div>
      <H>{history ? 'Riwayat Penyewaan' : 'Pesanan Saya'}</H>
      {!list ? <Skeleton className="h-40" /> : list.length === 0 ? <Empty title={history ? 'Belum ada riwayat' : 'Tidak ada pesanan aktif'} action={<Link to="/produk" className="btn-primary mt-2">Mulai sewa</Link>} />
        : <div className="space-y-3">{list.map(r => <OrderCard key={r.id} r={r} onCancel={history ? undefined : setTarget} />)}</div>}
      <Confirm open={!!target} title="Batalkan pesanan?" message={`Pesanan ${target ? rentalTitle(target) : ''} akan dibatalkan dan stok dilepas.`} confirmText="Ya, batalkan" onClose={() => setTarget(null)}
        onYes={async () => { const { error } = await supabase.rpc('cancel_rental', { p_rental: target!.id }); error ? toast(error.message, 'err') : (toast('Pesanan dibatalkan'), load()) }} />
    </div>
  )
}

export function Profile() {
  const { profile, session, refreshProfile } = useAuth(); const toast = useToast()
  const [f, setF] = useState({ full_name: '', phone: '', address: '' })
  useEffect(() => { if (profile) setF({ full_name: profile.full_name ?? '', phone: profile.phone ?? '', address: profile.address ?? '' }) }, [profile])
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (f.full_name.trim().length < 2) return toast('Nama minimal 2 karakter', 'err')
    const { error } = await supabase.from('profiles').update({ full_name: f.full_name.trim(), phone: f.phone.trim() || null, address: f.address.trim() || null }).eq('id', session!.user.id)
    if (error) return toast(error.message, 'err'); toast('Profil disimpan'); refreshProfile()
  }
  return (
    <div className="max-w-xl"><H>Profil</H>
      <form onSubmit={save} className="panel space-y-4 p-5">
        <Field label="Email"><input className="input opacity-60" disabled value={profile?.email ?? session?.user.email ?? ''} /></Field>
        <Field label="Nama lengkap"><input className="input" required value={f.full_name} onChange={e => setF({ ...f, full_name: e.target.value })} /></Field>
        <Field label="No. WhatsApp"><input className="input" inputMode="tel" placeholder="08xxxxxxxxxx" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Alamat"><textarea className="input" rows={3} value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></Field>
        <button className="btn-primary">Simpan perubahan</button>
      </form>
    </div>
  )
}

const CopyBtn = ({ text, label = 'Salin' }: { text: string; label?: string }) => {
  const toast = useToast()
  return <button type="button" className="btn-ghost btn-sm gap-1" onClick={async () => {
    try { await navigator.clipboard.writeText(text); toast('Tersalin') } catch { toast('Gagal menyalin, silakan salin manual', 'err') }
  }}><Copy size={14} />{label}</button>
}

export function Payments() {
  const { rows } = useMyRentals(); const { session } = useAuth(); const toast = useToast()
  const [pay0] = useSetting<PaymentSettings>('payment', DEFAULT_PAYMENT)
  const pay = useMemo(() => normalizePayment(pay0), [pay0])
  const [mine, setMine] = useState<Payment[]>([]); const [sel, setSel] = useState(''); const [method, setMethod] = useState('')
  const [amount, setAmount] = useState(0); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const [jaminan, setJaminan] = useState(false)
  const [sent, setSent] = useState<{ code: string; pickup_at: string | null } | null>(null)
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  const loadPay = useCallback(async () => {
    const { data } = await supabase.from('payments').select('*, rentals(rental_code, rental_items(products(name)))').order('created_at', { ascending: false })
    setMine((data as Payment[]) ?? [])
  }, [])
  useEffect(() => { loadPay() }, [loadPay])

  const payable = rows?.filter(r => ['pending', 'confirmed', 'awaiting_payment', 'paid', 'active_rental'].includes(r.status)) ?? []
  const rental = payable.find(r => r.id === sel)

  const already = rental ? mine.filter(p => p.rental_id === rental.id && p.payment_status !== 'rejected').reduce((a, p) => a + p.amount, 0) : 0
  const dpAmount = rental ? Math.ceil(rental.total_price * pay.dp_percent / 100) : 0
  const remain = rental ? Math.max(rental.total_price - already, 0) : 0
  const suggested = already === 0 ? dpAmount : remain
  useEffect(() => { if (rental) setAmount(suggested) }, [sel, rental?.total_price, pay.dp_percent, already, suggested])

  const bank = pay.banks.find(b => b.code === method && b.enabled)
  const isBank = Boolean(bank)
  const qrisUrl = method === 'QRIS' ? pay.qris_image_url : qrisFor(bank, pay.qris_image_url)
  const needProof = method !== '' && method !== 'CASH'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!rental) return toast('Pilih pesanan', 'err')
    if (!method) return toast('Pilih metode pembayaran', 'err')
    if (needProof) { if (!file) return toast('Unggah bukti pembayaran', 'err'); const v = validateImage(file); if (v) return toast(v, 'err') }
    if (amount <= 0 || amount > rental.total_price) return toast('Nominal tidak valid', 'err')
    setBusy(true)
    let path: string | null = null
    if (file && needProof) {
      path = `${session!.user.id}/${crypto.randomUUID()}.${extOf(file)}`
      const up = await supabase.storage.from('payment-proofs').upload(path, file, { contentType: file.type })
      if (up.error) { setBusy(false); return toast(up.error.message, 'err') }
    }
    const { error } = await supabase.from('payments').insert({ rental_id: rental.id, user_id: session!.user.id, amount, payment_method: method, proof_image: path })
    setBusy(false)
    if (error) return toast(error.message, 'err')
    toast('Pembayaran dikirim, menunggu verifikasi admin'); setSent({ code: rental.rental_code, pickup_at: rental.pickup_at ?? null }); setFile(null); setSel(''); setMethod(''); loadPay(); setJaminan(true)
  }

  const tile = 'flex h-12 w-full items-center justify-center rounded-lg'
  const card = (code: string, label: string, icon: ReactNode) => (
    <button type="button" key={code} onClick={() => setMethod(code)}
      className={`flex flex-col items-center gap-2 rounded-xl border p-3 transition ${method === code ? 'border-pine bg-pine/10' : 'border-white/10 bg-fern hover:border-pine/60'}`}>
      {icon}<span className="text-xs font-semibold">{label}</span>
    </button>
  )

  return (
    <div>
      <H>Pembayaran</H>
      <form onSubmit={submit} className="grid gap-5 lg:grid-cols-2">
        <div className="panel space-y-4 p-5">
          <h2 className="font-display text-3xl font-bold">Bayar pesanan</h2>
          <p className="text-sm text-bone/60">DP {pay.dp_percent}% di awal, pelunasan di akhir. Pembayaran diverifikasi manual oleh admin.</p>
          <Field label="1. Pilih pesanan">
            <select className="input" value={sel} onChange={e => setSel(e.target.value)}>
              <option value="">Pilih pesanan…</option>
              {payable.map(r => <option key={r.id} value={r.id}>{rentalTitle(r)} ({r.rental_code}) · {rupiah(r.total_price)}</option>)}
            </select>
          </Field>
          {rental && (
            <div className="space-y-2 rounded-xl bg-fern p-3 text-sm">
              <PickupLine at={rental.pickup_at} />
              <div className="flex justify-between"><span className="text-bone/60">Total tagihan</span><span className="font-semibold">{rupiah(rental.total_price)}</span></div>
              {already > 0 && <div className="flex justify-between"><span className="text-bone/60">Sudah dibayar / menunggu verifikasi</span><span>{rupiah(already)}</span></div>}
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" className={amount === dpAmount ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'} onClick={() => setAmount(dpAmount)}>DP {pay.dp_percent}% · {rupiah(dpAmount)}</button>
                <button type="button" className={amount === remain ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'} onClick={() => setAmount(remain)} disabled={remain <= 0}>{already > 0 ? 'Sisa tagihan' : 'Lunas'} · {rupiah(remain)}</button>
              </div>
              <Field label="Nominal (Rp)"><input className="input" type="number" min={1000} value={amount} onChange={e => setAmount(Number(e.target.value))} /></Field>
            </div>
          )}
          <div>
            <label className="label">2. Pilih metode pembayaran</label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {pay.banks.filter(b => b.enabled).map(b => card(b.code, b.label, <span className={`${tile} bg-white p-1.5`}><img src={b.logo} alt={b.label} className="max-h-full max-w-full object-contain" /></span>))}
              {card('QRIS', 'QRIS', <span className={`${tile} bg-ink text-pine`}><QrCode size={28} /></span>)}
              {card('CASH', 'Bayar Langsung', <span className={`${tile} bg-ink text-sun`}><Banknote size={28} /></span>)}
            </div>
          </div>
          <JaminanNotice />
        </div>

        <div className="panel space-y-4 p-5">
          <h2 className="font-display text-3xl font-bold">{method ? `Bayar via ${methodLabel(method)}` : 'Detail pembayaran'}</h2>
          {!method && <p className="text-sm text-bone/60">Pilih pesanan dan metode pembayaran di sebelah kiri, detailnya akan tampil di sini.</p>}
          {method && (
            <>
              <div className="rounded-xl bg-fern p-4">
                <p className="text-xs uppercase tracking-wider text-bone/50">Nominal yang harus dibayar</p>
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-display text-5xl font-extrabold text-pine">{rupiah(amount)}</p>
                  {amount > 0 && <CopyBtn text={String(amount)} label="Salin nominal" />}
                </div>
                {!rental && <p className="mt-1 text-xs text-sun">Pilih pesanan agar nominal terisi otomatis.</p>}
              </div>

              {isBank && bank && (
                <div className="rounded-xl bg-fern p-4">
                  <p className="text-xs uppercase tracking-wider text-bone/50">Transfer ke rekening {bank.label}</p>
                  {bank.account_number ? (
                    <>
                      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                        <p className="font-display text-3xl font-bold tracking-wider">{bank.account_number}</p>
                        <CopyBtn text={bank.account_number.replace(/\s|-/g, '')} label="Salin no. rekening" />
                      </div>
                      <p className="text-sm text-bone/70">a.n. <span className="font-semibold text-bone">{bank.account_holder || '-'}</span></p>
                    </>
                  ) : <p className="text-sm text-sun">Nomor rekening belum diisi admin.</p>}
                </div>
              )}

              {(method === 'QRIS' || isBank) && (
                <div className="rounded-xl bg-fern p-4 text-center">
                  <p className="mb-2 text-xs uppercase tracking-wider text-bone/50">Atau bayar dengan QRIS{pay.qris_merchant_name ? ` · ${pay.qris_merchant_name}` : ''}</p>
                  {qrisUrl ? <img src={qrisUrl} alt="QRIS pembayaran" className="mx-auto max-h-72 rounded-lg bg-white p-2" /> : <p className="text-sm text-sun">Gambar QRIS belum diunggah admin.</p>}
                  <p className="mt-3 text-xs text-bone/60">QRIS ini statis: masukkan sendiri nominal <span className="font-semibold text-bone">{rupiah(amount)}</span> di aplikasi bank / e-wallet kamu, lalu simpan bukti pembayarannya.</p>
                </div>
              )}

              {method === 'CASH' && <div className="rounded-xl bg-fern p-4 text-sm text-bone/70">Bayar langsung saat pengambilan barang di lokasi WEST TREK. Tekan tombol di bawah agar admin mencatat pembayaranmu.</div>}

              {needProof && <Field label="3. Unggah bukti pembayaran" hint="JPG/PNG/WebP, maks. 3 MB"><input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} /></Field>}
              {preview && needProof && <img src={preview} alt="Pratinjau bukti" className="max-h-48 rounded-lg" />}
            </>
          )}
          <button className="btn-primary w-full" disabled={busy || !sel || !method}>{busy ? 'Mengirim…' : 'Kirim pembayaran'}</button>
        </div>
      </form>

      <Modal open={jaminan} onClose={() => setJaminan(false)} title="Pembayaran terkirim">
        <p className="text-sm text-bone/70">Terima kasih! Pembayaranmu{sent?.code ? <> untuk pesanan <b className="text-bone">{sent.code}</b></> : null} sedang menunggu verifikasi admin.</p>
        <PickupBox at={sent?.pickup_at} className="mt-4" />
        <JaminanNotice className="mt-4" />
        <button className="btn-primary mt-5 w-full" onClick={() => setJaminan(false)}>Saya mengerti</button>
      </Modal>

      <h2 className="mb-3 mt-8 font-display text-3xl font-bold">Riwayat pembayaran</h2>
      {mine.length === 0 ? (
        <Empty title="Belum ada pembayaran" />
      ) : (
        <div className="panel divide-y divide-white/10">
          {mine.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
              <span>{p.rentals ? rentalTitle(p.rentals as any) : ''}</span>
              <span className={`badge ${PAY_STATUS[p.payment_status]?.cls}`}>
                {PAY_STATUS[p.payment_status]?.label === 'Pending'
                  ? 'Menunggu verifikasi'
                  : PAY_STATUS[p.payment_status]?.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function Notifications() {
  const [rows, setRows] = useState<Notification[] | null>(null)
  const load = useCallback(async () => { const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50); setRows((data as Notification[]) ?? []) }, [])
  useEffect(() => { load() }, [load])
  const readAll = async () => { await supabase.from('notifications').update({ is_read: true }).eq('is_read', false); load() }
  return (
    <div>
      <div className="flex items-start justify-between">
        <H>Notifikasi</H>
        {rows?.some(r => !r.is_read) && <button className="btn-ghost btn-sm" onClick={readAll}>Tandai semua dibaca</button>}
      </div>
      {!rows ? <Skeleton className="h-32" /> : rows.length === 0 ? <Empty title="Belum ada notifikasi" /> : (
        <div className="space-y-2">
          {rows.map(n => (
            <button key={n.id} onClick={async () => { await supabase.from('notifications').update({ is_read: true }).eq('id', n.id); load() }} className={`panel block w-full p-4 text-left ${n.is_read ? 'opacity-60' : 'border-pine/40'}`}>
              <p className="font-semibold">{!n.is_read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-pine" />}{n.title}</p>
              <p className="text-sm text-bone/70">{n.message}</p>
              <p className="mt-1 text-xs text-bone/40">{fmtDate(n.created_at)}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
