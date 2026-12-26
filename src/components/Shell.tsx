import { useState } from 'react'
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/Auth'
import { Logo } from './ui'

export interface NavItem { to: string; label: string; end?: boolean }

export default function Shell({ title, items }: { title: string; items: NavItem[] }) {
  const [open, setOpen] = useState(false)
  const { signOut, profile } = useAuth()
  const nav = useNavigate()
  const side = (
    <nav className="flex flex-col gap-1 p-3" aria-label={title}>
      {items.map(i => (
        <NavLink key={i.to} to={i.to} end={i.end} onClick={() => setOpen(false)}
          className={({ isActive }) => `rounded-lg px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-pine/15 text-pine' : 'text-bone/70 hover:bg-white/5'}`}>{i.label}</NavLink>
      ))}
      <Link to="/" className="rounded-lg px-3 py-2.5 text-sm font-semibold text-bone/70 hover:bg-white/5">← Ke Website</Link>
      <button onClick={async () => { await signOut(); nav('/') }} className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-red-300 hover:bg-white/5">Logout</button>
    </nav>
  )
  return (
    <div className="min-h-screen bg-ink">
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-white/10 bg-ink/90 px-4 backdrop-blur lg:hidden">
        <Logo className="h-7" />
        <button onClick={() => setOpen(o => !o)} className="rounded-lg p-2" aria-label="Menu"><svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg></button>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 border-r border-white/10 bg-moss transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center border-b border-white/10 px-4"><Link to="/"><Logo className="h-8" /></Link></div>
        <p className="px-4 pt-4 text-xs font-semibold text-bone/50">{title} · {profile?.full_name || 'Pengguna'}</p>
        {side}
      </aside>
      <main className="lg:pl-64"><div className="mx-auto max-w-6xl p-4 sm:p-6"><Outlet /></div></main>
    </div>
  )
}
