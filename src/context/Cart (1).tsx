import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { PRODUCT_SELECT, firstImage } from '../lib/data'
import type { Product } from '../lib/types'
import { useAuth } from '../context/Auth'
import { useCart } from '../context/Cart'
import { useToast } from '../context/Toast'
import { Empty, JaminanNotice, Skeleton } from '../components/ui'
import { addDays, calcPrice, diffDays, rupiah, todayISO } from '../lib/utils'

export default function Cart() {
  const { items, setQty, remove } = useCart(); const { session } = useAuth(); const toast = useToast(); const nav = useNavigate()
  const [prods, setProds] = useState<Product[] | null>(null)
  const [start, setStart] = useState(todayISO()); const [end, setEnd] = useState(addDays(todayISO(), 1))
  const [sel, setSel] = useState<Set<string>>(new Set()); const [avail, setAvail] = useState<Record<string, number>>({})
  const [notes, setNotes] = useState(''); const [busy, setBusy] = useState(false)
  const seen = useRef<Set<string>>(new Set())

  const ids = items.map(i => i.product_id).join(',')
  useEffect(() => {
    if (items.length === 0) { setProds([]); return }
    supabase.from('products').select(PRODUCT_SELECT).in('id', items.map(i => i.product_id)).eq('is_published', true)
      .then(({ data }) => setProds((data as Product[]) ?? []))
  }, [ids]) // eslint-disable-line

  // Barang yang baru muncul di keranjang otomatis tercentang
  useEffect(() => {
    if (!prods) return
    const fresh = prods.filter(p => !seen.current.has(p.id))
    if (fresh.length === 0) return
    fresh.forEach(p => seen.current.add(p.id))
    setSel(cur => new Set([...cur, ...fresh.map(p => p.id)]))
  }, [prods])

  const days = diffDays(start, end)
  const datesOk = start >= todayISO() && days >= 1 && days <= 60
  useEffect(() => {
    if (!prods || prods.length === 0 || !datesOk) { setAvail({}); return }
    let cancel = false
    Promise.all(prods.map(p => supabase.rpc('available_qty', { p_product: p.id, p_start: start, p_end: end }).then(r => [p.id, typeof r.data === 'number' ? r.data : -1] as const)))
      .then(res => { if (!cancel) setAvail(Object.fromEntries(res.filter(r => r[1] >= 0))) })
    return () => { cancel = true }
  }, [prods, start, end, datesOk])

  const rows = useMemo(() => items.map(i => {
    const p = prods?.find(x => x.id === i.product_id)
    const av = p ? avail[p.id] : undefined
    const usable = Boolean(p && p.status === 'available')
    const enough = av === undefined || av >= i.quantity
    const ok = usable && enough
    const price = p && datesOk ? calcPrice(days, p.daily_price, p.weekly_price) * i.quantity : 0
    return { i, p, av, usable, enough, ok, price }
  }), [items, prods, avail, datesOk, days])

  const chosen = rows.filter(r => r.ok && sel.has(r.i.product_id))
  const total = chosen.reduce((a, r) => a + r.price, 0)
  const okRows = rows.filter(r => r.ok)
  const allSelected = okRows.length > 0 && okRows.every(r => sel.has(r.i.product_id))
  const toggle = (id: string) => setSel(cur => { const n = new Set(cur); n.has(id) ? n.delete(id) : n.add(id); return n })

  const submit = async () => {
    if (!session) return nav('/masuk', { state: { from: '/keranjang' } })
    if (chosen.length === 0) return toast('Centang minimal satu barang', 'err')
    if (!datesOk) return toast('Pilih tanggal yang valid', 'err')
    setBusy(true)
    const { error } = await supabase.rpc('create_rental', { p_items: chosen.map(r => ({ product_id: r.i.product_id, quantity: r.i.quantity })), p_start: start, p_end: end, p_notes: notes || null })
    setBusy(false)
    if (error) return toast(error.message, 'err')
    remove(chosen.map(r => r.i.product_id))
    toast('Pesanan diajukan! Admin akan segera mengonfirmasi.'); nav('/akun/pesanan')
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-28">
      <h1 className="font-display text-5xl font-extrabold uppercase">Keranjang</h1>
      <p className="mt-1 text-bone/60">Centang barang yang ingin disewa, lalu sewa sekaligus dalam satu pesanan.</p>

      {prods === null ? <Skeleton className="mt-6 h-64" /> : items.length === 0 ? (
        <div className="mt-6"><Empty title="Keranjang masih kosong" hint="Tambahkan perlengkapan dari katalog, lalu pilih mana yang mau disewa." action={<Link to="/produk" className="btn-primary">Lihat katalog</Link>} /></div>
      ) : (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <div className="panel grid grid-cols-2 gap-3 p-4">
              <div><label className="label" htmlFor="cs">Tanggal sewa</label><input id="cs" type="date" className="input" min={todayISO()} value={start} onChange={e => { setStart(e.target.value); if (e.target.value >= end) setEnd(addDays(e.target.value, 1)) }} /></div>
              <div><label className="label" htmlFor="ce">Tanggal kembali</label><input id="ce" type="date" className="input" min={addDays(start, 1)} value={end} onChange={e => setEnd(e.target.value)} /></div>
              {!datesOk && <p className="col-span-2 text-sm text-red-300">Pilih tanggal yang valid (kembali setelah sewa, maksimal 60 hari).</p>}
            </div>

            <label className="flex cursor-pointer items-center gap-2 px-1 text-sm font-semibold">
              <input type="checkbox" className="h-4 w-4" checked={allSelected} disabled={okRows.length === 0}
                onChange={() => setSel(allSelected ? new Set() : new Set(okRows.map(r => r.i.product_id)))} />
              Pilih semua ({chosen.length}/{rows.length} dipilih)
            </label>

            {rows.map(({ i, p, av, usable, enough, ok, price }) => (
              <div key={i.product_id} className={`panel flex gap-3 p-3 ${ok ? '' : 'opacity-80'}`}>
                <input type="checkbox" className="mt-1 h-4 w-4 shrink-0" aria-label={`Pilih ${p?.name ?? 'barang'}`} disabled={!ok} checked={ok && sel.has(i.product_id)} onChange={() => toggle(i.product_id)} />
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-fern">
                  {p && firstImage(p) ? <img src={firstImage(p)!} alt={p.name} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-[10px] text-bone/30">Tanpa foto</div>}
                </div>
                <div className="min-w-0 flex-1">
                  {p ? (
                    <>
                      <Link to={`/produk/${p.slug}`} className="line-clamp-2 font-semibold leading-snug hover:text-pine">{p.name}</Link>
                      <p className="text-xs text-bone/50">{p.categories?.name} · {rupiah(p.daily_price)} / hari</p>
                      {!usable && <p className="mt-1 text-xs text-red-300">Barang sedang tidak tersedia.</p>}
                      {usable && !enough && <p className="mt-1 text-xs text-red-300">{av === 0 ? 'Habis di tanggal ini.' : `Hanya tersedia ${av} unit di tanggal ini, kurangi jumlahnya.`}</p>}
                      {usable && enough && av !== undefined && <p className="mt-1 text-xs text-pine">{av} unit tersedia</p>}
                    </>
                  ) : <p className="font-semibold text-red-300">Barang ini sudah tidak tersedia di katalog.</p>}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button className="btn-ghost btn-sm !px-2" aria-label="Kurangi" onClick={() => setQty(i.product_id, i.quantity - 1)} disabled={i.quantity <= 1}><Minus size={14} /></button>
                      <span className="w-8 text-center font-semibold" aria-live="polite">{i.quantity}</span>
                      <button className="btn-ghost btn-sm !px-2" aria-label="Tambah" onClick={() => setQty(i.product_id, Math.min(i.quantity + 1, av !== undefined && av > 0 ? av : p?.total_stock ?? 50))} disabled={!p}><Plus size={14} /></button>
                    </div>
                    <div className="flex items-center gap-3">
                      {p && datesOk && <span className="font-display text-xl font-bold text-sun">{rupiah(price)}</span>}
                      <button className="rounded-lg p-1.5 text-red-300 hover:bg-white/5" aria-label="Hapus dari keranjang" onClick={() => { remove([i.product_id]); setSel(c => { const n = new Set(c); n.delete(i.product_id); return n }) }}><Trash2 size={18} /></button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <div className="panel p-5">
              <h2 className="flex items-center gap-2 font-display text-3xl font-bold"><ShoppingCart size={22} />Ringkasan</h2>
              <dl className="mt-3 space-y-1 text-sm text-bone/70">
                <div className="flex justify-between"><dt>Barang dipilih</dt><dd className="font-semibold text-bone">{chosen.length}</dd></div>
                <div className="flex justify-between"><dt>Durasi</dt><dd className="font-semibold text-bone">{datesOk ? days : 0} hari</dd></div>
              </dl>
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="text-xs text-bone/50">Estimasi total</p>
                <p className="font-display text-4xl font-extrabold text-sun">{rupiah(total)}</p>
                <p className="mt-1 text-xs text-bone/50">DP 50% di awal, pelunasan di akhir.</p>
              </div>
              <div className="mt-3"><label className="label" htmlFor="cn">Catatan (opsional)</label><input id="cn" className="input" maxLength={500} placeholder="Tujuan pendakian, jam ambil, dll." value={notes} onChange={e => setNotes(e.target.value)} /></div>
              <button className="btn-primary mt-4 w-full" disabled={busy || (session ? chosen.length === 0 || !datesOk : false)} onClick={submit}>
                {busy ? 'Mengirim…' : session ? `Sewa ${chosen.length} barang terpilih` : 'Login untuk menyewa'}
              </button>
            </div>
            <JaminanNotice />
          </aside>
        </div>
      )}
    </div>
  )
}
