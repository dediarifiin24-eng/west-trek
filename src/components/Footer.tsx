import { Link } from 'react-router-dom'
import { Logo } from './ui'
import { useBusiness, waLink } from '../lib/data'

export default function Footer() {
  const b = useBusiness()
  return (
    <footer className="mt-24 border-t border-white/10 bg-moss">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-bone/60">Penyewaan tenda, carrier, dan perlengkapan outdoor. {b.tagline}.</p>
        </div>
        <div>
          <h3 className="font-display text-lg font-bold">Halaman</h3>
          <ul className="mt-3 space-y-2 text-sm text-bone/70">
            <li><Link className="hover:text-pine" to="/produk">Katalog Produk</Link></li>
            <li><Link className="hover:text-pine" to={{ pathname: '/', hash: '#tentang' }}>Tentang Kami</Link></li>
            <li><Link className="hover:text-pine" to={{ pathname: '/', hash: '#syarat' }}>Syarat & Ketentuan</Link></li>
            <li><Link className="hover:text-pine" to="/masuk">Login</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="font-display text-lg font-bold">Kontak</h3>
          <ul className="mt-3 space-y-2 text-sm text-bone/70">
            <li>{b.address}</li>
            <li><a className="hover:text-pine" href={waLink(b)} target="_blank" rel="noreferrer">WhatsApp {b.phone}</a></li>
            <li><a className="hover:text-pine" href={`https://instagram.com/${b.instagram}`} target="_blank" rel="noreferrer">Instagram @{b.instagram}</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-bone/50">© {new Date().getFullYear()} WEST TREK. Seluruh hak dilindungi.</div>
    </footer>
  )
}
