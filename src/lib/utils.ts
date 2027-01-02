export const rupiah = (n: number | null | undefined) =>
  'Rp' + new Intl.NumberFormat('id-ID').format(n ?? 0)

export const todayISO = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}
export const diffDays = (a: string, b: string) =>
  Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86400000)
export const fmtDate = (iso: string) =>
  new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

// harus sama persis dengan fungsi SQL calc_price()
export const calcPrice = (days: number, daily: number, weekly?: number | null) =>
  weekly && weekly > 0 && days >= 7 ? Math.floor(days / 7) * weekly + (days % 7) * daily : days * daily

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

export const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Menunggu konfirmasi', cls: 'bg-yellow-500/15 text-yellow-300' },
  confirmed: { label: 'Dikonfirmasi', cls: 'bg-sky-500/15 text-sky-300' },
  awaiting_payment: { label: 'Menunggu pembayaran', cls: 'bg-orange-500/15 text-orange-300' },
  paid: { label: 'Sudah dibayar', cls: 'bg-emerald-500/15 text-emerald-300' },
  active_rental: { label: 'Sedang disewa', cls: 'bg-pine/20 text-pine' },
  returned: { label: 'Dikembalikan', cls: 'bg-violet-500/15 text-violet-300' },
  completed: { label: 'Selesai', cls: 'bg-white/10 text-bone/80' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-red-500/15 text-red-300' }
}
export const STATUS_KEYS = Object.keys(STATUS)
export const BLOCKING = ['pending', 'confirmed', 'awaiting_payment', 'paid', 'active_rental']

export const validateImage = (f: File): string | null => {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return 'Format harus JPG, PNG, atau WebP'
  if (f.size > 3 * 1024 * 1024) return 'Ukuran file maksimal 3 MB'
  return null
}
export const extOf = (f: File) => (f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg')

// ---------- Pembayaran (BRI / BCA / BNI / QRIS / CASH) ----------
export const BANK_DEFS = [
  { code: 'BRI', label: 'Bank BRI', logo: '/banks/bri.png' },
  { code: 'BCA', label: 'Bank BCA', logo: '/banks/bca.png' },
  { code: 'BNI', label: 'Bank BNI', logo: '/banks/bni.png' }
] as const

export const METHOD_LABEL: Record<string, string> = {
  BRI: 'Bank BRI', BCA: 'Bank BCA', BNI: 'Bank BNI', QRIS: 'QRIS', CASH: 'Bayar Langsung', TRANSFER: 'Transfer Bank'
}
// Data lama bisa tersimpan huruf kecil ('transfer'), jadi selalu dibandingkan dalam huruf besar
export const methodLabel = (m: string) => METHOD_LABEL[m?.toUpperCase()] ?? m

export const PAY_STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Pending', cls: 'bg-yellow-500/15 text-yellow-300' },
  paid: { label: 'Terverifikasi', cls: 'bg-emerald-500/15 text-emerald-300' },
  rejected: { label: 'Ditolak', cls: 'bg-red-500/15 text-red-300' }
}

// Pastikan ketiga bank selalu ada dan lengkap, walau data di database masih kosong/lama
export function normalizePayment<T extends { banks?: unknown }>(p: T): T & { banks: import('./types').BankSetting[] } {
  const saved = (Array.isArray(p.banks) ? p.banks : []) as Partial<import('./types').BankSetting>[]
  const banks = BANK_DEFS.map(d => {
    const b = saved.find(x => x.code === d.code) ?? {}
    return {
      code: d.code, label: b.label || d.label, logo: b.logo || d.logo,
      account_number: b.account_number ?? '', account_holder: b.account_holder ?? '',
      use_shared_qris: b.use_shared_qris ?? true, qris_image_url: b.qris_image_url ?? '',
      enabled: b.enabled ?? false
    }
  })
  return { ...p, banks }
}

// QRIS yang dipakai sebuah bank: QRIS khusus bank jika ada dan tidak memakai QRIS bersama, selain itu QRIS utama
export const qrisFor = (bank: import('./types').BankSetting | undefined, mainUrl: string) =>
  bank && !bank.use_shared_qris && bank.qris_image_url ? bank.qris_image_url : mainUrl

export const csvCell = (v: unknown) => {
  const t = String(v ?? '')
  const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(t) ? `'${t}` : t // cegah rumus berbahaya di Excel
  return `"${safe.replace(/"/g, '""')}"`
}
export const rentalTitle = (r: {
  rental_code?: string | null
  rental_items?: { quantity?: number; products?: { name?: string | null } | null }[] | null
}) => {
  const names = (r.rental_items ?? [])
    .map(i => i.products?.name)
    .filter((n): n is string => Boolean(n))
  if (names.length === 0) return r.rental_code || 'Penyewaan'
  return names.length === 1 ? names[0] : `${names[0]} +${names.length - 1} lainnya`
}

// ---------- Jam pengambilan barang (3 jam setelah pemesanan, ditampilkan dalam WIB) ----------
export const pickupParts = (iso: string) => {
  const d = new Date(iso)
  const date = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })
  const time = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).replace('.', ':')
  return { date, time: `${time} WIB` }
}
