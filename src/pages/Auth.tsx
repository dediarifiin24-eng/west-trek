import { FormEvent, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/Auth'
import { useToast } from '../context/Toast'
import { Field, Logo } from '../components/ui'

const Google = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8a6.1 6.1 0 1 1 0-12.2c1.9 0 3.1.8 3.8 1.5l2.6-2.5A9.6 9.6 0 0 0 12 2.4a9.6 9.6 0 1 0 0 19.2c5.5 0 9.2-3.9 9.2-9.3 0-.6-.1-1.1-.2-1.6z" /></svg>
)

function Frame({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden px-4 py-24">
      <img src="/hero/hiker.jpg" alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-ink/60 via-ink/80 to-ink" />
      <div className="pop panel w-full max-w-md bg-moss/90 p-7 backdrop-blur">
        <Link to="/" className="mb-6 block"><Logo /></Link>
        <h1 className="font-display text-4xl font-extrabold uppercase">{title}</h1>
        <p className="mb-6 mt-1 text-sm text-bone/60">{sub}</p>
        {children}
      </div>
    </div>
  )
}

function GoogleButton({ label }: { label: string }) {
  const toast = useToast()
  return (
    <button type="button" className="btn-ghost w-full" onClick={async () => {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + '/masuk' } })
      if (error) toast(error.message, 'err')
    }}><Google /> {label}</button>
  )
}
const Or = () => <div className="my-4 flex items-center gap-3 text-xs text-bone/40"><span className="h-px flex-1 bg-white/10" />atau<span className="h-px flex-1 bg-white/10" /></div>

export function Login() {
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false)
  const { session, profile } = useAuth(); const nav = useNavigate(); const loc = useLocation(); const toast = useToast()
  const from = (loc.state as { from?: string } | null)?.from

  useEffect(() => {
    if (session && profile) nav(profile.role === 'admin' ? '/admin' : from ?? '/akun', { replace: true })
  }, [session, profile, nav, from])

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw })
    setBusy(false)
    if (error) toast(error.message === 'Invalid login credentials' ? 'Email atau password salah' : error.message === 'Email not confirmed' ? 'Email belum diverifikasi. Cek kotak masuk Anda.' : error.message, 'err')
  }
  return (
    <Frame title="Masuk" sub="Selamat datang kembali, petualang.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className="input" type="password" required autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
        <div className="text-right"><Link to="/lupa-password" className="text-xs font-semibold text-pine hover:underline">Lupa password?</Link></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Memproses…' : 'Login'}</button>
      </form>
      <Or /><GoogleButton label="Login dengan Google" />
      <p className="mt-6 text-center text-sm text-bone/60">Belum punya akun? <Link to="/daftar" className="font-semibold text-pine">Daftar</Link></p>
    </Frame>
  )
}

export function Register() {
  const [f, setF] = useState({ name: '', email: '', pw: '', pw2: '' }); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false)
  const toast = useToast()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (f.name.trim().length < 2) return toast('Nama lengkap minimal 2 karakter', 'err')
    if (f.pw.length < 8) return toast('Password minimal 8 karakter', 'err')
    if (f.pw !== f.pw2) return toast('Konfirmasi password tidak sama', 'err')
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({ email: f.email.trim(), password: f.pw, options: { data: { full_name: f.name.trim() }, emailRedirectTo: window.location.origin + '/masuk' } })
    setBusy(false)
    if (error) return toast(error.message, 'err')
    if (data.user && data.user.identities?.length === 0) return toast('Email ini sudah terdaftar. Silakan login.', 'err')
    if (data.session) toast('Akun berhasil dibuat'); else setDone(true)
  }
  if (done) return (
    <Frame title="Cek email Anda" sub="Verifikasi email diperlukan.">
      <p className="text-sm text-bone/80">Kami mengirim tautan verifikasi ke <b>{f.email}</b>. Klik tautan itu, lalu login.</p>
      <Link to="/masuk" className="btn-primary mt-5 w-full">Ke halaman login</Link>
    </Frame>
  )
  return (
    <Frame title="Daftar" sub="Buat akun untuk mulai menyewa.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nama lengkap"><input className="input" required autoComplete="name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Password" hint="Minimal 8 karakter"><input className="input" type="password" required autoComplete="new-password" value={f.pw} onChange={e => setF({ ...f, pw: e.target.value })} /></Field>
        <Field label="Konfirmasi password"><input className="input" type="password" required autoComplete="new-password" value={f.pw2} onChange={e => setF({ ...f, pw2: e.target.value })} /></Field>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Memproses…' : 'Daftar'}</button>
      </form>
      <Or /><GoogleButton label="Daftar dengan Google" />
      <p className="mt-6 text-center text-sm text-bone/60">Sudah punya akun? <Link to="/masuk" className="font-semibold text-pine">Login</Link></p>
    </Frame>
  )
}

export function Forgot() {
  const [email, setEmail] = useState(''); const [sent, setSent] = useState(false); const toast = useToast()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/reset-password' })
    if (error) toast(error.message, 'err'); else setSent(true)
  }
  return (
    <Frame title="Lupa password" sub="Kami kirim tautan reset ke email Anda.">
      {sent ? <p className="text-sm text-bone/80">Jika email terdaftar, tautan reset telah dikirim. Cek juga folder spam.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Email"><input className="input" type="email" required value={email} onChange={e => setEmail(e.target.value)} /></Field>
          <button className="btn-primary w-full">Kirim tautan reset</button>
        </form>)}
      <p className="mt-6 text-center text-sm"><Link to="/masuk" className="font-semibold text-pine">Kembali ke login</Link></p>
    </Frame>
  )
}

export function ResetPassword() {
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState(''); const toast = useToast(); const nav = useNavigate()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pw.length < 8) return toast('Password minimal 8 karakter', 'err')
    if (pw !== pw2) return toast('Konfirmasi password tidak sama', 'err')
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) return toast(error.message, 'err')
    toast('Password berhasil diubah'); nav('/akun')
  }
  return (
    <Frame title="Password baru" sub="Buka halaman ini dari tautan di email Anda.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Password baru"><input className="input" type="password" required autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
        <Field label="Konfirmasi password"><input className="input" type="password" required autoComplete="new-password" value={pw2} onChange={e => setPw2(e.target.value)} /></Field>
        <button className="btn-primary w-full">Simpan password</button>
      </form>
    </Frame>
  )
}
