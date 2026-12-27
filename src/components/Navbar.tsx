import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/Auth'
import { ShoppingCart } from 'lucide-react'
import { useCart } from '../context/Cart'
import { Logo } from './ui'

function CartLink() {
  const { count } = useCart()
  return (
    <Link to="/keranjang" aria-label={`Keranjang, ${count} barang`} className="relative rounded-lg p-2 text-bone/80 transition hover:text-pine">
      <ShoppingCart size={22} />
      {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-pine px-1 text-[11px] font-extrabold text-ink">{count}</span>}
    </Link>
  )
}

export default function Navbar() {
  const { session, profile, isAdmin, signOut } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 40)
    h(); window.addEventListener('scroll', h, { passive: true })
    return () => window.removeEventListener('scroll', h)
  }, [])
  useEffect(() => { setOpen(false); setMenu(false) }, [loc.pathname, loc.hash])

  const link = 'rounded-lg px-3 py-2 text-sm font-semibold text-bone/80 transition hover:text-pine'
  const home = (hash: string) => ({ pathname: '/', hash })
  const solid = scrolled || loc.pathname !== '/' || open

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${solid ? 'border-b border-white/10 bg-ink/85 backdrop-blur-xl' : 'bg-gradient-to-b from-ink/70 to-transparent'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link to="/" aria-label="WEST TREK beranda"><Logo /></Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label="Utama">
          <NavLink to="/" end className={({ isActive }) => `${link} ${isActive && !loc.hash ? 'text-pine' : ''}`}>Home</NavLink>
          <NavLink to="/produk" className={({ isActive }) => `${link} ${isActive ? 'text-pine' : ''}`}>Produk</NavLink>
          <Link to={home('#kategori')} className={link}>Kategori</Link>
          <Link to={home('#tentang')} className={link}>Tentang Kami</Link>
          <Link to={home('#kontak')} className={link}>Kontak</Link>
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <CartLink />
          {session ? (
            <div className="relative">
              <button onClick={() => setMenu(m => !m)} className="flex items-center gap-2 rounded-full border border-white/15 py-1 pl-1 pr-3 text-sm font-semibold hover:border-pine" aria-haspopup="menu" aria-expanded={menu}>
                <span className="grid h-7 w-7 place-items-center rounded-full bg-pine text-xs font-extrabold text-ink">{(profile?.full_name || session.user.email || '?')[0].toUpperCase()}</span>
                <span className="max-w-[110px] truncate">{profile?.full_name?.split(' ')[0] || 'Akun'}</span>
              </button>
              {menu && (
                <div className="pop absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-white/10 bg-moss shadow-2xl" role="menu">
                  {isAdmin && <Link className="block px-4 py-2.5 text-sm hover:bg-white/5" to="/admin">Dashboard Admin</Link>}
                  <Link className="block px-4 py-2.5 text-sm hover:bg-white/5" to="/akun">Dashboard Saya</Link>
                  <Link className="block px-4 py-2.5 text-sm hover:bg-white/5" to="/akun/profil">Profil</Link>
                  <Link className="block px-4 py-2.5 text-sm hover:bg-white/5" to="/akun/pesanan">Pesanan Saya</Link>
                  <button className="block w-full px-4 py-2.5 text-left text-sm text-red-300 hover:bg-white/5" onClick={async () => { await signOut(); nav('/') }}>Logout</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/masuk" className="btn-ghost btn-sm">Login</Link>
              <Link to="/daftar" className="btn-primary btn-sm">Register</Link>
            </>
          )}
        </div>
        <div className="flex items-center md:hidden">
        <CartLink />
        <button className="rounded-lg p-2" onClick={() => setOpen(o => !o)} aria-label="Menu" aria-expanded={open}>
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
        </button>
        </div>
      </div>
      {open && (
        <div className="slidein border-t border-white/10 bg-ink/95 px-4 pb-4 md:hidden">
          <div className="flex flex-col py-2">
            <Link className={link} to="/">Home</Link>
            <Link className={link} to="/produk">Produk</Link>
            <Link className={link} to="/keranjang">Keranjang</Link>
            <Link className={link} to={home('#kategori')}>Kategori</Link>
            <Link className={link} to={home('#tentang')}>Tentang Kami</Link>
            <Link className={link} to={home('#kontak')}>Kontak</Link>
          </div>
          {session ? (
            <div className="flex flex-col gap-2">
              {isAdmin && <Link to="/admin" className="btn-primary">Dashboard Admin</Link>}
              <Link to="/akun" className="btn-ghost">Dashboard Saya</Link>
              <button className="btn-ghost text-red-300" onClick={async () => { await signOut(); nav('/') }}>Logout</button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2"><Link to="/masuk" className="btn-ghost">Login</Link><Link to="/daftar" className="btn-primary">Register</Link></div>
          )}
        </div>
      )}
    </header>
  )
}
