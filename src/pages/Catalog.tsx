import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PRODUCT_SELECT } from '../lib/data'
import type { Category, Product } from '../lib/types'
import ProductCard from '../components/ProductCard'
import { Empty, Skeleton } from '../components/ui'
import { addDays, todayISO } from '../lib/utils'

const PAGE = 12
// Pencarian: huruf besar/kecil dan aksen diabaikan, dan semua kata harus ada di nama, kategori, atau deskripsi produk
const norm = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const haystack = (p: Product) => norm([p.name, p.categories?.name, p.description, p.size_capacity].filter(Boolean).join(' '))
export default function Catalog() {
  const [sp, setSp] = useSearchParams()
  const [cats, setCats] = useState<Category[]>([])
  const [items, setItems] = useState<Product[] | null>(null)
  const [avail, setAvail] = useState<Record<string, number>>({})
  const [q, setQ] = useState(''); const [maxPrice, setMax] = useState(''); const [onlyAvail, setOnly] = useState(false)
  const [sort, setSort] = useState('new'); const [shown, setShown] = useState(PAGE)
  const cat = sp.get('kategori') ?? ''

  useEffect(() => {
    supabase.from('categories').select('*').order('name').then(({ data }) => setCats((data as Category[]) ?? []))
    supabase.from('products').select(PRODUCT_SELECT).eq('is_published', true).order('created_at', { ascending: false })
      .then(({ data }) => setItems((data as Product[]) ?? []))
    supabase.rpc('products_availability', { p_start: todayISO(), p_end: addDays(todayISO(), 1) }).then(({ data }) => {
      const m: Record<string, number> = {}; (data as { product_id: string; available: number }[] | null)?.forEach(r => (m[r.product_id] = r.available)); setAvail(m)
    })
  }, [])
  useEffect(() => setShown(PAGE), [q, cat, maxPrice, onlyAvail, sort])

  const list = useMemo(() => {
    const terms = norm(q).split(/\s+/).filter(Boolean)
    let r = (items ?? []).filter(p =>
      (!cat || p.categories?.slug === cat) &&
      (terms.length === 0 || terms.every(t => haystack(p).includes(t))) &&
      (!maxPrice || p.daily_price <= Number(maxPrice)) &&
      (!onlyAvail || (p.status === 'available' && (avail[p.id] ?? 1) > 0)))
    if (sort === 'low') r = [...r].sort((a, b) => a.daily_price - b.daily_price)
    if (sort === 'high') r = [...r].sort((a, b) => b.daily_price - a.daily_price)
    if (sort === 'name') r = [...r].sort((a, b) => a.name.localeCompare(b.name))
    return r
  }, [items, cat, q, maxPrice, onlyAvail, sort, avail])

  const setCat = (s: string) => { const n = new URLSearchParams(sp); s ? n.set('kategori', s) : n.delete('kategori'); setSp(n) }
  return (
    <div className="mx-auto max-w-7xl px-4 pb-10 pt-28">
      <h1 className="font-display text-6xl font-extrabold uppercase">Katalog</h1>
      <p className="mt-1 text-bone/60">Pilih perlengkapan, lalu tentukan tanggal sewa di halaman detail.</p>

      <div className="panel mt-6 grid gap-3 p-4 md:grid-cols-12">
        <input className="input md:col-span-4" placeholder="Cari produk atau kategori…" value={q} onChange={e => setQ(e.target.value)} aria-label="Cari produk" />
        <select className="input md:col-span-2" value={maxPrice} onChange={e => setMax(e.target.value)} aria-label="Harga maksimal">
          <option value="">Semua harga</option><option value="10000">≤ Rp10.000</option><option value="25000">≤ Rp25.000</option><option value="50000">≤ Rp50.000</option>
        </select>
        <select className="input md:col-span-2" value={sort} onChange={e => setSort(e.target.value)} aria-label="Urutkan">
          <option value="new">Terbaru</option><option value="low">Harga terendah</option><option value="high">Harga tertinggi</option><option value="name">Nama A–Z</option>
        </select>
        <label className="flex items-center gap-2 text-sm md:col-span-4"><input type="checkbox" className="h-4 w-4 accent-[#5fae74]" checked={onlyAvail} onChange={e => setOnly(e.target.checked)} /> Hanya yang tersedia</label>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
        {[{ slug: '', name: 'Semua' }, ...cats].map(c => (
          <button key={c.slug} onClick={() => setCat(c.slug)} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold transition ${cat === c.slug ? 'border-pine bg-pine text-ink' : 'border-white/15 hover:border-pine'}`}>{c.name}</button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {items === null && Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-80" />)}
        {list.slice(0, shown).map(p => <ProductCard key={p.id} p={p} avail={avail[p.id]} />)}
      </div>
      {items && list.length === 0 && <Empty title="Produk tidak ditemukan" hint="Coba ubah kata kunci atau filter." action={<button className="btn-ghost" onClick={() => { setQ(''); setMax(''); setOnly(false); setCat('') }}>Reset filter</button>} />}
      {list.length > shown && <div className="mt-8 text-center"><button className="btn-ghost" onClick={() => setShown(s => s + PAGE)}>Muat lebih banyak ({list.length - shown})</button></div>}
    </div>
  )
}
