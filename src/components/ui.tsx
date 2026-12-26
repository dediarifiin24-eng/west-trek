import { ReactNode, useEffect } from 'react'
import { Link } from 'react-router-dom'

export function Logo({ className = 'h-9' }: { className?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className={className} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M32 58V36M32 36c-8 0-12-6-12-14M32 36c8 0 12-6 12-14M20 22c-6 0-9-5-9-13M44 22c6 0 9-5 9-13M20 22c0-6-3-11-8-14M44 22c0-6 3-11 8-14M32 36c-5-4-6-10-5-17M32 36c5-4 6-10 5-17" />
      </svg>
      <span className="font-display text-2xl font-extrabold leading-none tracking-wide">WEST<span className="text-pine"> TREK</span></span>
    </span>
  )
}

export const Skeleton = ({ className = 'h-40' }: { className?: string }) => <div className={`skeleton ${className}`} />

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-center gap-2 px-6 py-14 text-center">
      <svg viewBox="0 0 48 48" className="h-12 w-12 text-pine/70" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 40 18 14l8 14 5-8 13 20z" strokeLinejoin="round" /></svg>
      <p className="font-display text-2xl font-bold">{title}</p>
      {hint && <p className="max-w-sm text-sm text-bone/60">{hint}</p>}
      {action}
    </div>
  )
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', h); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={e => e.stopPropagation()}
        className={`pop max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-white/10 bg-moss p-5 sm:rounded-2xl ${wide ? 'max-w-3xl' : 'max-w-md'}`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-bone/60 hover:bg-white/10" aria-label="Tutup">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Confirm({ open, title, message, confirmText = 'Hapus', onYes, onClose }: { open: boolean; title: string; message: string; confirmText?: string; onYes: () => void; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-bone/70">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>Batal</button>
        <button className="btn-danger" onClick={() => { onYes(); onClose() }}>{confirmText}</button>
      </div>
    </Modal>
  )
}

export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <div><label className="label">{label}</label>{children}{hint && <p className="mt-1 text-xs text-bone/50">{hint}</p>}</div>
)

export const NeedSetup = () => (
  <div className="mx-auto mt-32 max-w-lg rounded-2xl border border-sun/40 bg-moss p-6">
    <h1 className="font-display text-3xl font-bold text-sun">Supabase belum dikonfigurasi</h1>
    <p className="mt-2 text-sm text-bone/70">Salin <code>.env.example</code> menjadi <code>.env</code>, isi <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, lalu jalankan ulang. Panduan lengkap ada di README.md.</p>
    <Link to="/" className="btn-ghost mt-4">Muat ulang</Link>
  </div>
)
