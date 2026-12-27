import { Link } from 'react-router-dom'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '../context/Cart'
import { useToast } from '../context/Toast'
import type { Product } from '../lib/types'
import { firstImage } from '../lib/data'
import { rupiah } from '../lib/utils'

export default function ProductCard({ p, avail }: { p: Product; avail?: number }) {
  const img = firstImage(p)
  const { add, items } = useCart(); const toast = useToast()
  const inCart = items.some(i => i.product_id === p.id)
  const ok = p.status === 'available' && (avail === undefined || avail > 0)
  const label = p.status !== 'available' ? (p.status === 'maintenance' ? 'Perawatan' : 'Tidak tersedia') : avail === undefined ? 'Tersedia' : avail > 0 ? `Tersedia ${avail}` : 'Sedang disewa'
  return (
    <article className="group panel flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-pine/50 hover:shadow-[0_20px_50px_-20px_#5fae7455]">
      <Link to={`/produk/${p.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-fern">
        {img ? <img src={img} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          : <div className="grid h-full place-items-center text-bone/30">Belum ada foto</div>}
        <span className={`badge absolute left-3 top-3 backdrop-blur ${ok ? 'bg-ink/70 text-pine' : 'bg-ink/70 text-red-300'}`}>{label}</span>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-semibold text-pine">{p.categories?.name ?? 'Tanpa kategori'}</p>
        <h3 className="mt-1 line-clamp-2 min-h-[2.5rem] font-semibold leading-snug">{p.name}</h3>
        <p className="mt-2"><span className="font-display text-2xl font-extrabold text-sun">{rupiah(p.daily_price)}</span><span className="text-xs text-bone/50"> / hari</span></p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link to={`/produk/${p.slug}`} className="btn-ghost btn-sm">Lihat Detail</Link>
          <Link to={`/produk/${p.slug}#sewa`} className={`btn-primary btn-sm ${ok ? '' : 'opacity-50'}`}>Sewa</Link>
        </div>
        <button type="button" disabled={p.status !== 'available'} className="btn-ghost btn-sm mt-2 w-full gap-1.5 disabled:opacity-40"
          onClick={() => { add(p.id, 1); toast(inCart ? 'Jumlah di keranjang ditambah' : 'Masuk ke keranjang') }}>
          <ShoppingCart size={15} />{inCart ? 'Tambah lagi ke keranjang' : 'Masukkan keranjang'}
        </button>
      </div>
    </article>
  )
}
