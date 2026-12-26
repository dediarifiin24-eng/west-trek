import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { PRODUCT_SELECT, useBusiness, waLink } from '../lib/data'
import type { Category, Product } from '../lib/types'
import ProductCard from '../components/ProductCard'
import { Skeleton } from '../components/ui'

function useReveal() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current; if (!el) return
    const io = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('in')), { threshold: .12 })
    el.querySelectorAll('.reveal').forEach(n => io.observe(n))
    return () => io.disconnect()
  })
  return ref
}

function Hero() {
  const photo = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    const h = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (photo.current) photo.current.style.transform = `translate3d(0, ${Math.min(window.scrollY, 700) * 0.25}px, 0)` }) }
    window.addEventListener('scroll', h, { passive: true })
    return () => window.removeEventListener('scroll', h)
  }, [])
  const flies = Array.from({ length: 14 }, (_, i) => ({ l: 8 + ((i * 37) % 84), t: 40 + ((i * 53) % 50), dx: ((i % 5) - 2) * 26, dy: -40 - (i % 4) * 24, d: (i * 0.9) % 7, tm: 6 + (i % 5) }))
  return (
    <section className="relative isolate min-h-[100svh] overflow-hidden bg-ink">
      {/* Foto pendaki: paling atas, transparan, memudar ke bawah */}
      <div ref={photo} className="absolute inset-x-0 top-0 -z-10 h-[88svh] min-h-[560px]">
        <div className="hero-fade h-full w-full overflow-hidden">
          <img src="/hero/hiker.jpg" alt="Pendaki berdiri di puncak gunung memegang peta" className="hero-photo h-full w-full object-cover object-[62%_35%] opacity-[.72]" fetchPriority="high" />
        </div>
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/55 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-1/2 bg-gradient-to-t from-ink via-ink/80 to-transparent" />
      <div className="mist absolute inset-x-[-10%] bottom-[22%] -z-10 h-40 bg-gradient-to-r from-transparent via-bone/10 to-transparent blur-2xl" />
      {/* siluet punggung gunung bergerak pelan */}
      <svg className="ridge-b absolute inset-x-[-5%] bottom-[10%] -z-10 w-[110%] text-moss/80" viewBox="0 0 1440 200" preserveAspectRatio="none" aria-hidden><path fill="currentColor" d="M0 200V120l120-50 130 60 160-90 150 80 170-60 190 90 140-70 180 60 200-80v240z" /></svg>
      <svg className="ridge-a absolute inset-x-[-5%] bottom-0 -z-10 w-[110%] text-ink" viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden><path fill="currentColor" d="M0 160V90l140-40 120 50 180-70 160 60 200-50 170 60 160-40 150 50 160-30v110z" /></svg>
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
        {flies.map((f, i) => <span key={i} className="firefly" style={{ left: `${f.l}%`, top: `${f.t}%`, ['--dx' as string]: `${f.dx}px`, ['--dy' as string]: `${f.dy}px`, ['--d' as string]: `${f.d}s`, ['--t' as string]: `${f.tm}s` }} />)}
      </div>

      <div className="mx-auto flex min-h-[100svh] max-w-7xl flex-col justify-end px-4 pb-24 pt-32 sm:pb-28">
        <p className="rise mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-pine/40 bg-ink/50 px-3.5 py-1.5 text-xs font-semibold text-pine backdrop-blur" style={{ animationDelay: '.1s' }}>
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-pine" /> Rental perlengkapan camping · Kasihan, Bantul
        </p>
        <h1 className="font-display text-[clamp(3.4rem,11vw,9.5rem)] font-black uppercase leading-[.86] tracking-tight">
          <span className="rise block" style={{ animationDelay: '.2s' }}>Explore the wild</span>
          <span className="rise block text-bone/90" style={{ animationDelay: '.35s' }}>with <span className="text-pine">West Trek</span></span>
        </h1>
        <p className="rise mt-6 max-w-xl text-base leading-relaxed text-bone/80 sm:text-lg" style={{ animationDelay: '.55s' }}>
          Perlengkapan camping berkualitas untuk menemani petualanganmu. Sewa lebih mudah, jelajahi lebih jauh.
        </p>
        <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: '.7s' }}>
          <Link to="/produk" className="btn-primary px-7 py-3.5 text-base">Jelajahi Produk</Link>
          <Link to={{ pathname: '/', hash: '#kategori' }} className="btn-ghost bg-ink/40 px-7 py-3.5 text-base backdrop-blur">Lihat Perlengkapan</Link>
        </div>
        <div className="rise mt-12 hidden gap-8 text-sm text-bone/70 sm:flex" style={{ animationDelay: '.9s' }}>
          <p><b className="font-display text-3xl text-sun">2K</b><br />tarif mulai / hari</p>
          <p><b className="font-display text-3xl text-sun">50%</b><br />DP saat pesan</p>
          <p><b className="font-display text-3xl text-sun">1×</b><br />sewa untuk sekali jalan</p>
        </div>
      </div>
      <a href="#kategori" aria-label="Gulir ke bawah" className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 sm:block" style={{ animation: 'float 2.4s ease-in-out infinite' }}>
        <svg viewBox="0 0 24 40" className="h-9 text-bone/60" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="4" y="2" width="16" height="30" rx="8" /><path d="M12 9v6" strokeLinecap="round" /></svg>
      </a>
    </section>
  )
}

export default function Home() {
  const b = useBusiness()
  const [cats, setCats] = useState<Category[]>([])
  const [prods, setProds] = useState<Product[] | null>(null)
  const ref = useReveal()

  useEffect(() => {
    supabase.from('categories').select('*').order('name').then(({ data }) => setCats((data as Category[]) ?? []))
    supabase.from('products').select(PRODUCT_SELECT).eq('is_published', true).order('created_at', { ascending: false }).limit(8)
      .then(({ data }) => setProds((data as Product[]) ?? []))
  }, [])

  const mapSrc = `https://www.google.com/maps?q=${encodeURIComponent(b.map_query)}&output=embed`
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.map_query)}`

  return (
    <div ref={ref}>
      <Hero />

      <section id="kategori" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-8">
        <div className="reveal flex items-end justify-between gap-4">
          <h2 className="font-display text-5xl font-extrabold uppercase sm:text-6xl">Pilih perlengkapanmu</h2>
          <Link to="/produk" className="hidden text-sm font-semibold text-pine hover:underline sm:block">Semua produk</Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {cats.length === 0 && Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
          {cats.map((c, i) => (
            <Link key={c.id} to={`/produk?kategori=${c.slug}`} style={{ transitionDelay: `${i * 40}ms` }}
              className="reveal group panel relative overflow-hidden p-4 transition hover:border-pine/60 hover:bg-fern">
              <p className="font-semibold leading-tight">{c.name}</p>
              <p className="mt-1 line-clamp-2 text-xs text-bone/50">{c.description}</p>
              <span className="absolute -bottom-6 -right-4 font-display text-7xl font-black text-white/[.03] transition group-hover:text-pine/10">{c.name[0]}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-7xl px-4">
        <div className="reveal flex items-end justify-between gap-4">
          <h2 className="font-display text-5xl font-extrabold uppercase sm:text-6xl">Produk unggulan</h2>
          <Link to="/produk" className="btn-ghost btn-sm">Lihat semua</Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {prods === null && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80" />)}
          {prods?.map(p => <ProductCard key={p.id} p={p} />)}
        </div>
        {prods?.length === 0 && <p className="mt-6 text-bone/60">Belum ada produk. Admin dapat menambahkannya dari dashboard.</p>}
      </section>

      <section id="tentang" className="mx-auto mt-28 grid max-w-7xl scroll-mt-20 gap-10 px-4 lg:grid-cols-2">
        <div className="reveal">
          <h2 className="font-display text-5xl font-extrabold uppercase sm:text-6xl">Tentang WEST TREK</h2>
          <p className="mt-5 text-lg leading-relaxed text-bone/75">WEST TREK menyediakan layanan penyewaan perlengkapan camping untuk mendukung aktivitas outdoor dan petualangan pelanggan — dari tenda, carrier, sleeping bag, sampai alat masak dan penerangan.</p>
          <p className="mt-4 leading-relaxed text-bone/60">Promo bulan ini: sekali sewa untuk sekali jalan di wilayah DIY & Jawa Tengah. Keselamatan dan kenyamananmu di jalur adalah prioritas kami.</p>
        </div>
        <div id="syarat" className="reveal panel scroll-mt-24 p-6">
          <h3 className="font-display text-3xl font-bold text-sun">Syarat & Ketentuan</h3>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-bone/80">
            <li>Seluruh tim penyewa wajib memfollow Instagram <a className="text-pine underline" href={`https://instagram.com/${b.instagram}`} target="_blank" rel="noreferrer">@{b.instagram}</a> untuk mendapatkan promo sekali sewa untuk sekali jalan.</li>
            <li>Promo sewa untuk sekali jalan berlaku di wilayah DIY & Jawa Tengah.</li>
            <li>Jaminan berupa identitas (KTP, SIM, kartu pelajar): 1 identitas milik penyewa wanita, atau 2 identitas milik penyewa pria.</li>
            <li>Pembayaran wajib DP 50% di awal dan pelunasan di akhir.</li>
            <li>Segala kerusakan ditanggung penyewa dengan ganti rugi sesuai kerusakan yang ada.</li>
          </ol>
        </div>
      </section>

      <section id="kontak" className="mx-auto mt-28 max-w-7xl scroll-mt-20 px-4">
        <h2 className="reveal font-display text-5xl font-extrabold uppercase sm:text-6xl">Lokasi & kontak</h2>
        <div className="reveal mt-8 grid gap-5 lg:grid-cols-5">
          <div className="panel flex flex-col gap-4 p-6 lg:col-span-2">
            <div><p className="text-xs font-semibold text-bone/50">Alamat</p><p className="mt-1 text-lg font-semibold">{b.address}</p></div>
            <div><p className="text-xs font-semibold text-bone/50">Reservasi</p><p className="mt-1">WhatsApp {b.phone}<br />Instagram @{b.instagram}</p></div>
            <div className="mt-auto flex flex-col gap-2">
              <a className="btn-primary" href={b.maps_url} target="_blank" rel="noreferrer">Buka Google Maps</a>
              <a className="btn-ghost" href={dir} target="_blank" rel="noreferrer">Petunjuk Arah</a>
              <a className="btn-ghost" href={waLink(b)} target="_blank" rel="noreferrer">Chat WhatsApp Admin</a>
            </div>
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/10 lg:col-span-3">
            <iframe title="Lokasi WEST TREK" src={mapSrc} className="h-80 w-full grayscale invert-[.92] contrast-[.9] lg:h-full" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
        </div>
      </section>
    </div>
  )
}
