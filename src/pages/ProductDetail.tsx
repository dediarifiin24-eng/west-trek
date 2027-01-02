import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '../context/Cart'
import { supabase } from '../lib/supabase'
import { PRODUCT_SELECT } from '../lib/data'
import type { Product } from '../lib/types'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import ProductCard from '../components/ProductCard'
import { Skeleton } from '../components/ui'
import { OrderSuccess, loadOrderInfo, type OrderInfo } from '../components/PickupNotice'
import { addDays, calcPrice, diffDays, rupiah, todayISO } from '../lib/utils'

export default function ProductDetail() {
  const { slug } = useParams(); const nav = useNavigate(); const loc = useLocation()
  const { session } = useAuth(); const toast = useToast(); const { add } = useCart()
  const [p, setP] = useState<Product | null | undefined>(undefined)
  const [related, setRelated] = useState<Product[]>([])
  const [img, setImg] = useState(0)
  const [start, setStart] = useState(todayISO()); const [end, setEnd] = useState(addDays(todayISO(), 1))
  const [qty, setQty] = useState(1); const [notes, setNotes] = useState('')
  const [avail, setAvail] = useState<number | null>(null); const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<OrderInfo | null>(null)

  useEffect(() => {
    setP(undefined); setImg(0)
    supabase.from('products').select(PRODUCT_SELECT).eq('slug', slug).eq('is_published', true).maybeSingle().then(({ data }) => {
      setP((data as Product) ?? null)
      if (data) supabase.from('products').select(PRODUCT_SELECT).eq('is_published', true).eq('category_id', (data as Product).category_id ?? '').neq('id', (data as Product).id).limit(4)
        .then(r => setRelated((r.data as Product[]) ?? []))
    })
  }, [slug])

  const days = diffDays(start, end)
  const datesOk = start >= todayISO() && days >= 1 && days <= 60
  useEffect(() => {
    if (!p || !datesOk) { setAvail(null); return }
    supabase.rpc('available_qty', { p_product: p.id, p_start: start, p_end: end }).then(({ data }) => setAvail(typeof data === 'number' ? data : null))
  }, [p, start, end, datesOk])
  useEffect(() => { if (loc.hash === '#sewa') setTimeout(() => document.getElementById('sewa')?.scrollIntoView({ behavior: 'smooth' }), 400) }, [loc.hash, p])

  if (p === undefined) return <div className="mx-auto max-w-6xl px-4 pt-28"><Skeleton className="h-[28rem]" /></div>
  if (p === null) return <div className="mx-auto max-w-xl px-4 pt-32 text-center"><h1 className="font-display text-5xl font-bold">Produk tidak ditemukan</h1><Link to="/produk" className="btn-primary mt-6">Kembali ke katalog</Link></div>

  const imgs = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)
  const total = datesOk ? calcPrice(days, p.daily_price, p.weekly_price) * qty : 0
  const canRent = p.status === 'available' && datesOk && avail !== null && avail >= qty && qty >= 1

  const submit = async () => {
    if (!session) return nav('/masuk', { state: { from: `/produk/${p.slug}#sewa` } })
    setBusy(true)
    const { data: rentalId, error } = await supabase.rpc('create_rental', { p_items: [{ product_id: p.id, quantity: qty }], p_start: start, p_end: end, p_notes: notes || null })
    if (error) { setBusy(false); return toast(error.message, 'err') }
    const info = typeof rentalId === 'string' ? await loadOrderInfo(rentalId) : { rental_code: '', pickup_at: null }
    setBusy(false); setDone(info)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-28">
      <nav className="mb-5 text-sm text-bone/50"><Link to="/produk" className="hover:text-pine">Produk</Link> / {p.categories?.name} / <span className="text-bone/80">{p.name}</span></nav>
      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="aspect-square overflow-hidden rounded-2xl border border-white/10 bg-fern">
            {imgs[img] ? <img key={imgs[img].id} src={imgs[img].image_url} alt={p.name} className="pop h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-bone/30">Belum ada foto</div>}
          </div>
          {imgs.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto">{imgs.map((i, n) => (
            <button key={i.id} onClick={() => setImg(n)} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${n === img ? 'border-pine' : 'border-transparent opacity-60'}`}><img src={i.image_url} alt="" className="h-full w-full object-cover" /></button>))}</div>}
        </div>
        <div>
          <p className="text-sm font-semibold text-pine">{p.categories?.name}</p>
          <h1 className="mt-1 font-display text-5xl font-extrabold uppercase leading-none">{p.name}</h1>
          <p className="mt-4"><span className="font-display text-4xl font-extrabold text-sun">{rupiah(p.daily_price)}</span><span className="text-bone/50"> / hari</span>{p.weekly_price ? <span className="ml-3 text-sm text-bone/60">{rupiah(p.weekly_price)} / minggu</span> : null}</p>
          {p.description && <p className="mt-4 leading-relaxed text-bone/75">{p.description}</p>}
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            {[['Kondisi', p.condition], ['Ukuran / kapasitas', p.size_capacity], ['Stok total', String(p.total_stock)], ['Status', p.status === 'available' ? 'Tersedia' : p.status === 'maintenance' ? 'Perawatan' : 'Tidak tersedia']].filter(r => r[1]).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-moss p-3"><dt className="text-xs text-bone/50">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>))}
          </dl>
          {p.specifications && <div className="mt-5"><h2 className="font-display text-2xl font-bold">Spesifikasi</h2><p className="mt-1 whitespace-pre-line text-sm text-bone/70">{p.specifications}</p></div>}

          <div id="sewa" className="panel mt-6 scroll-mt-24 p-5">
            <h2 className="font-display text-3xl font-bold">Ajukan penyewaan</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="s">Tanggal sewa</label><input id="s" type="date" className="input" min={todayISO()} value={start} onChange={e => { setStart(e.target.value); if (e.target.value >= end) setEnd(addDays(e.target.value, 1)) }} /></div>
              <div><label className="label" htmlFor="e">Tanggal kembali</label><input id="e" type="date" className="input" min={addDays(start, 1)} value={end} onChange={e => setEnd(e.target.value)} /></div>
              <div><label className="label" htmlFor="q">Jumlah</label><input id="q" type="number" min={1} max={Math.max(1, avail ?? p.total_stock)} className="input" value={qty} onChange={e => setQty(Math.max(1, Number(e.target.value) || 1))} /></div>
              <div className="flex flex-col justify-end text-sm"><span className="text-bone/50">Ketersediaan</span><b className={avail === 0 ? 'text-red-300' : 'text-pine'}>{avail === null ? '—' : avail === 0 ? 'Habis di tanggal ini' : `${avail} unit tersedia`}</b></div>
            </div>
            <div className="mt-3"><label className="label" htmlFor="n">Catatan (opsional)</label><input id="n" className="input" maxLength={500} placeholder="Tujuan pendakian, jam ambil, dll." value={notes} onChange={e => setNotes(e.target.value)} /></div>
            {!datesOk && <p className="mt-3 text-sm text-red-300">Pilih tanggal yang valid (kembali setelah sewa, maksimal 60 hari).</p>}
            {datesOk && avail !== null && qty > avail && <p className="mt-3 text-sm text-red-300">Jumlah melebihi stok yang tersedia pada tanggal itu.</p>}
            <div className="mt-4 flex items-end justify-between border-t border-white/10 pt-4">
              <div className="text-sm text-bone/60">Durasi {datesOk ? days : 0} hari × {qty} unit<br />Estimasi total <b className="font-display text-3xl text-sun">{rupiah(total)}</b></div>
              <div className="flex flex-wrap justify-end gap-2">
                <button className="btn-ghost gap-1.5" disabled={p.status !== 'available'} onClick={() => { add(p.id, qty); toast('Masuk ke keranjang') }}><ShoppingCart size={16} />Keranjang</button>
                <button className="btn-primary" disabled={!canRent || busy} onClick={submit}>{busy ? 'Mengirim…' : session ? 'Ajukan Penyewaan' : 'Login untuk menyewa'}</button>
              </div>
            </div>
            <p className="mt-3 text-xs text-bone/50">Pembayaran: DP 50% di awal, pelunasan di akhir. Saat pengambilan barang, wajib membawa KTP atau kartu pelajar (asli) sebagai jaminan.</p>
          </div>
        </div>
      </div>
      {related.length > 0 && <section className="mt-16"><h2 className="font-display text-4xl font-bold uppercase">Rekomendasi lainnya</h2>
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">{related.map(r => <ProductCard key={r.id} p={r} />)}</div></section>}
      <OrderSuccess info={done} onClose={() => { setDone(null); nav('/akun/pesanan') }} />
    </div>
  )
}
