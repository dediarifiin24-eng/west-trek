import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { PRODUCT_SELECT, firstImage } from '../lib/data'
import type { Product } from '../lib/types'
import { useCart } from '../context/Cart'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Empty, Skeleton } from '../components/ui'
import { addDays, calcPrice, diffDays, rupiah, todayISO } from '../lib/utils'

export default function Cart() {
  const { items, setQty, remove } = useCart()
  const { session } = useAuth()
  const toast = useToast()
  const nav = useNavigate()

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string[]>([])
  const [start, setStart] = useState(todayISO())
  const [end, setEnd] = useState(addDays(todayISO(), 1))
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const ids = items.map(i => i.product_id)
    if (ids.length === 0) {
      setProducts([])
      setSelected([])
      setLoading(false)
      return
    }
    setLoading(true)
    supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .in('id', ids)
      .then(({ data }) => {
        const list = (data as Product[]) ?? []
        setProducts(list)
        setSelected(prev => {
          const valid = prev.filter(id => ids.includes(id))
          return valid.length > 0 ? valid : ids
        })
        setLoading(false)
      })
  }, [items])

  const days = diffDays(start, end)
  const datesOk = start >= todayISO() && days >= 1 && days <= 60

  const rows = useMemo(() => {
    return items
      .map(i => ({ ...i, product: products.find(p => p.id === i.product_id) }))
      .filter(r => Boolean(r.product)) as { product_id: string; quantity: number; product: Product }[]
  }, [items, products])

  const allSelected = rows.length > 0 && selected.length === rows.length
  const toggleAll = () => setSelected(allSelected ? [] : rows.map(r => r.product_id))
  const toggleOne = (id: string) =>
    setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))

  const chosenRows = rows.filter(r => selected.includes(r.product_id))
  const total = datesOk
    ? chosenRows.reduce(
        (sum, r) => sum + calcPrice(days, r.product.daily_price, r.product.weekly_price) * r.quantity,
        0
      )
    : 0

  const submit = async () => {
    if (chosenRows.length === 0) return toast('Pilih minimal 1 barang', 'err')
    if (!datesOk) return toast('Tanggal sewa tidak valid', 'err')
    if (!session) return nav('/masuk', { state: { from: '/keranjang' } })

    setBusy(true)
    const { error } = await supabase.rpc('create_rental', {
      p_items: chosenRows.map(r => ({ product_id: r.product_id, quantity: r.quantity })),
      p_start: start,
      p_end: end,
      p_notes: notes || null
    })
    setBusy(false)

    if (error) return toast(error.message, 'err')
    remove(chosenRows.map(r => r.product_id))
    toast('Pesanan berhasil diajukan!')
    nav('/akun/pesanan')
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-16 pt-28">
      <h1 className="mb-6 font-display text-5xl font-extrabold uppercase">Keranjang</h1>

      {loading ? (
        <Skeleton className="h-48" />
      ) : rows.length === 0 ? (
        <Empty
          title="Keranjang masih kosong"
          hint="Pilih perlengkapan yang ingin kamu sewa dari katalog."
          action={
            <Link to="/produk" className="btn-primary mt-2">
              Lihat katalog
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <div className="panel flex items-center justify-between px-4 py-3 text-sm">
              <label className="flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  className="h-4 w-4 accent-pine"
                />
                Pilih semua ({rows.length})
              </label>
              {selected.length > 0 && (
                <button
                  type="button"
                  className="text-xs text-red-300 hover:underline"
                  onClick={() => remove(selected)}
                >
                  Hapus terpilih
                </button>
              )}
            </div>

            {rows.map(({ product: p, quantity, product_id }) => {
              const img = firstImage(p)
              const checked = selected.includes(product_id)
              return (
                <div
                  key={product_id}
                  className={`panel flex items-center gap-4 p-4 ${checked ? 'border-pine/50' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleOne(product_id)}
                    className="h-4 w-4 shrink-0 accent-pine"
                  />
                  <Link
                    to={`/produk/${p.slug}`}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-fern"
                  >
                    {img && <img src={img} alt={p.name} className="h-full w-full object-cover" />}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link to={`/produk/${p.slug}`} className="font-semibold hover:text-pine">
                      {p.name}
                    </Link>
                    <p className="text-sm text-sun">{rupiah(p.daily_price)} / hari</p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        type="button"
                        className="btn-ghost btn-sm px-2.5"
                        onClick={() => setQty(product_id, quantity - 1)}
                      >
                        −
                      </button>
                      <span className="w-8 text-center text-sm font-semibold">{quantity}</span>
                      <button
                        type="button"
                        className="btn-ghost btn-sm px-2.5"
                        onClick={() => setQty(product_id, Math.min(quantity + 1, p.total_stock || 50))}
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove([product_id])}
                    className="rounded-lg p-2 text-bone/50 hover:bg-white/5 hover:text-red-300"
                    aria-label="Hapus barang"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              )
            })}
          </div>

          <div className="panel h-fit space-y-4 p-5">
            <h2 className="font-display text-3xl font-bold">Ringkasan sewa</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="cs">Tanggal sewa</label>
                <input
                  id="cs"
                  type="date"
                  className="input"
                  min={todayISO()}
                  value={start}
                  onChange={e => {
                    setStart(e.target.value)
                    if (e.target.value >= end) setEnd(addDays(e.target.value, 1))
                  }}
                />
              </div>
              <div>
                <label className="label" htmlFor="ce">Tanggal kembali</label>
                <input
                  id="ce"
                  type="date"
                  className="input"
                  min={addDays(start, 1)}
                  value={end}
                  onChange={e => setEnd(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="cn">Catatan (opsional)</label>
              <input
                id="cn"
                className="input"
                maxLength={500}
                placeholder="Jam ambil, tujuan, dll."
                value={notes}
                onChange={e => setNotes(e.target.value)}
              />
            </div>
            <div className="border-t border-white/10 pt-3 text-sm">
              <div className="flex justify-between text-bone/70">
                <span>Barang dipilih</span>
                <span>{chosenRows.length} item</span>
              </div>
              <div className="flex justify-between text-bone/70">
                <span>Durasi</span>
                <span>{datesOk ? days : 0} hari</span>
              </div>
              <div className="mt-2 flex items-end justify-between">
                <span className="font-semibold">Estimasi total</span>
                <span className="font-display text-3xl font-extrabold text-sun">{rupiah(total)}</span>
              </div>
            </div>
            <button
              type="button"
              className="btn-primary w-full"
              disabled={busy || chosenRows.length === 0 || !datesOk}
              onClick={submit}
            >
              {busy ? 'Mengirim…' : session ? `Sewa (${chosenRows.length} item)` : 'Login untuk menyewa'}
            </button>
            <p className="text-xs text-bone/50">
              Saat pengambilan barang, wajib membawa KTP atau kartu pelajar (asli) sebagai jaminan.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
