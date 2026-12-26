import { FormEvent, useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useToast } from '../../context/Toast'
import { PRODUCT_SELECT, firstImage } from '../../lib/data'
import type { Category, Product, ProductImage } from '../../lib/types'
import { Confirm, Empty, Field, Modal, Skeleton } from '../../components/ui'
import { addDays, extOf, rupiah, slugify, todayISO, validateImage } from '../../lib/utils'

type Form = { name: string; category_id: string; daily_price: string; weekly_price: string; total_stock: string; description: string; specifications: string; condition: string; size_capacity: string; status: string; is_published: boolean }
const EMPTY: Form = { name: '', category_id: '', daily_price: '', weekly_price: '', total_stock: '1', description: '', specifications: '', condition: 'Baik', size_capacity: '', status: 'available', is_published: true }

export default function Products() {
  const toast = useToast()
  const [items, setItems] = useState<Product[] | null>(null); const [cats, setCats] = useState<Category[]>([]); const [avail, setAvail] = useState<Record<string, number>>({})
  const [open, setOpen] = useState(false); const [editing, setEditing] = useState<Product | null>(null)
  const [f, setF] = useState<Form>(EMPTY); const [files, setFiles] = useState<File[]>([]); const [existing, setExisting] = useState<ProductImage[]>([]); const [busy, setBusy] = useState(false)
  const [del, setDel] = useState<Product | null>(null); const [q, setQ] = useState('')

  const load = useCallback(async () => {
    const [p, c, a] = await Promise.all([
      supabase.from('products').select(PRODUCT_SELECT).order('created_at', { ascending: false }),
      supabase.from('categories').select('*').order('name'),
      supabase.rpc('products_availability', { p_start: todayISO(), p_end: addDays(todayISO(), 1) })])
    setItems((p.data as Product[]) ?? []); setCats((c.data as Category[]) ?? [])
    const m: Record<string, number> = {}; (a.data as { product_id: string; available: number }[] | null)?.forEach(r => (m[r.product_id] = r.available)); setAvail(m)
  }, [])
  useEffect(() => { load() }, [load])

  const openNew = () => { setEditing(null); setF(EMPTY); setFiles([]); setExisting([]); setOpen(true) }
  const openEdit = (p: Product) => {
    setEditing(p); setFiles([]); setExisting([...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order))
    setF({ name: p.name, category_id: p.category_id ?? '', daily_price: String(p.daily_price), weekly_price: p.weekly_price ? String(p.weekly_price) : '', total_stock: String(p.total_stock), description: p.description ?? '', specifications: p.specifications ?? '', condition: p.condition ?? '', size_capacity: p.size_capacity ?? '', status: p.status, is_published: p.is_published })
    setOpen(true)
  }
  const pick = (list: FileList | null) => {
    if (!list) return
    const ok: File[] = []
    for (const file of Array.from(list)) { const e = validateImage(file); e ? toast(`${file.name}: ${e}`, 'err') : ok.push(file) }
    setFiles(x => [...x, ...ok].slice(0, 8))
  }
  const removeExisting = async (img: ProductImage) => {
    if (img.storage_path) await supabase.storage.from('product-images').remove([img.storage_path])
    const { error } = await supabase.from('product_images').delete().eq('id', img.id)
    if (error) return toast(error.message, 'err'); setExisting(x => x.filter(i => i.id !== img.id))
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const daily = Number(f.daily_price), weekly = f.weekly_price ? Number(f.weekly_price) : null, stock = Number(f.total_stock)
    if (f.name.trim().length < 2) return toast('Nama produk minimal 2 karakter', 'err')
    if (!(daily >= 0) || f.daily_price === '') return toast('Harga harian tidak valid', 'err')
    if (weekly !== null && weekly < 0) return toast('Harga mingguan tidak valid', 'err')
    if (!Number.isInteger(stock) || stock < 0) return toast('Stok harus bilangan bulat ≥ 0', 'err')
    setBusy(true)
    const payload = { name: f.name.trim(), category_id: f.category_id || null, daily_price: daily, weekly_price: weekly, total_stock: stock, description: f.description || null, specifications: f.specifications || null, condition: f.condition || null, size_capacity: f.size_capacity || null, status: f.status, is_published: f.is_published }
    let id = editing?.id
    if (editing) {
      const { error } = await supabase.from('products').update(payload).eq('id', editing.id)
      if (error) { setBusy(false); return toast(error.message, 'err') }
    } else {
      const slug = `${slugify(f.name)}-${Math.random().toString(36).slice(2, 6)}`
      const { data, error } = await supabase.from('products').insert({ ...payload, slug }).select('id').single()
      if (error) { setBusy(false); return toast(error.message, 'err') }
      id = data.id
    }
    let order = existing.reduce((m, i) => Math.max(m, i.sort_order), -1) + 1
    for (const file of files) {
      const path = `${id}/${crypto.randomUUID()}.${extOf(file)}`
      const up = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type })
      if (up.error) { toast(`Upload gagal: ${up.error.message}`, 'err'); continue }
      const url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
      await supabase.from('product_images').insert({ product_id: id, image_url: url, storage_path: path, sort_order: order++ })
    }
    setBusy(false); setOpen(false); toast(editing ? 'Produk diperbarui' : 'Produk ditambahkan'); load()
  }

  const remove = async (p: Product) => {
    const paths = (p.product_images ?? []).map(i => i.storage_path).filter(Boolean) as string[]
    const { error } = await supabase.from('products').delete().eq('id', p.id)
    if (error) {
      if (error.code === '23503') { await supabase.from('products').update({ is_published: false, status: 'unavailable' }).eq('id', p.id); toast('Produk punya riwayat sewa, jadi disembunyikan dari katalog (tidak dihapus permanen).') }
      else toast(error.message, 'err')
    } else { if (paths.length) await supabase.storage.from('product-images').remove(paths); toast('Produk dihapus') }
    load()
  }

  const shown = items?.filter(p => p.name.toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-5xl font-extrabold uppercase">Produk</h1>
        <div className="flex gap-2"><input className="input w-48" placeholder="Cari…" value={q} onChange={e => setQ(e.target.value)} /><button className="btn-primary" onClick={openNew}>+ Tambah Produk</button></div>
      </div>
      {!shown ? <Skeleton className="h-64" /> : shown.length === 0 ? <Empty title="Belum ada produk" hint="Tambahkan produk pertama Anda." action={<button className="btn-primary mt-2" onClick={openNew}>Tambah Produk</button>} /> : (
        <div className="panel overflow-x-auto"><table className="w-full min-w-[720px]"><thead className="border-b border-white/10"><tr><th className="th">Produk</th><th className="th">Kategori</th><th className="th">Harga/hari</th><th className="th">Stok (tersedia hari ini)</th><th className="th">Status</th><th className="th" /></tr></thead>
          <tbody className="divide-y divide-white/5">{shown.map(p => (
            <tr key={p.id}><td className="td"><div className="flex items-center gap-3"><div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-fern">{firstImage(p) && <img src={firstImage(p)} alt="" className="h-full w-full object-cover" />}</div><span className="font-semibold">{p.name}</span></div></td>
              <td className="td text-bone/70">{p.categories?.name ?? '—'}</td><td className="td">{rupiah(p.daily_price)}</td><td className="td">{avail[p.id] ?? '–'} / {p.total_stock}</td>
              <td className="td"><span className={`badge ${p.is_published && p.status === 'available' ? 'bg-pine/20 text-pine' : 'bg-white/10 text-bone/60'}`}>{!p.is_published ? 'Draft' : p.status === 'available' ? 'Tayang' : p.status === 'maintenance' ? 'Perawatan' : 'Nonaktif'}</span></td>
              <td className="td text-right"><button className="btn-ghost btn-sm mr-2" onClick={() => openEdit(p)}>Edit</button><button className="btn-ghost btn-sm text-red-300" onClick={() => setDel(p)}>Hapus</button></td></tr>))}</tbody></table></div>)}

      <Modal open={open} onClose={() => !busy && setOpen(false)} title={editing ? 'Edit Produk' : 'Tambah Produk'} wide>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Nama produk"><input className="input" required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field></div>
          <Field label="Kategori"><select className="input" value={f.category_id} onChange={e => setF({ ...f, category_id: e.target.value })}><option value="">Tanpa kategori</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Ukuran / kapasitas"><input className="input" value={f.size_capacity} onChange={e => setF({ ...f, size_capacity: e.target.value })} placeholder="mis. 4 orang, 45 L" /></Field>
          <Field label="Harga sewa per hari (Rp)"><input className="input" type="number" min={0} required value={f.daily_price} onChange={e => setF({ ...f, daily_price: e.target.value })} /></Field>
          <Field label="Harga sewa mingguan (Rp)" hint="Opsional"><input className="input" type="number" min={0} value={f.weekly_price} onChange={e => setF({ ...f, weekly_price: e.target.value })} /></Field>
          <Field label="Stok total (unit)" hint="Stok tersedia dihitung otomatis dari pesanan aktif per tanggal"><input className="input" type="number" min={0} required value={f.total_stock} onChange={e => setF({ ...f, total_stock: e.target.value })} /></Field>
          <Field label="Kondisi"><input className="input" value={f.condition} onChange={e => setF({ ...f, condition: e.target.value })} /></Field>
          <div className="sm:col-span-2"><Field label="Deskripsi"><textarea className="input" rows={3} value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></Field></div>
          <div className="sm:col-span-2"><Field label="Spesifikasi"><textarea className="input" rows={3} value={f.specifications} onChange={e => setF({ ...f, specifications: e.target.value })} /></Field></div>
          <Field label="Status produk"><select className="input" value={f.status} onChange={e => setF({ ...f, status: e.target.value })}><option value="available">Tersedia</option><option value="unavailable">Tidak tersedia</option><option value="maintenance">Perawatan</option></select></Field>
          <Field label="Publikasi"><select className="input" value={String(f.is_published)} onChange={e => setF({ ...f, is_published: e.target.value === 'true' })}><option value="true">Dipublikasikan</option><option value="false">Draft (disembunyikan)</option></select></Field>
          <div className="sm:col-span-2">
            <Field label="Foto produk" hint="Pilih dari galeri / file manager. JPG, PNG, WebP · maks. 3 MB · maks. 8 foto"><input className="input" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => { pick(e.target.files); e.target.value = '' }} /></Field>
            <div className="mt-3 flex flex-wrap gap-2">
              {existing.map(i => <div key={i.id} className="relative h-20 w-20 overflow-hidden rounded-lg"><img src={i.image_url} alt="" className="h-full w-full object-cover" /><button type="button" onClick={() => removeExisting(i)} className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-xs" aria-label="Hapus foto">✕</button></div>)}
              {files.map((file, n) => <div key={n} className="relative h-20 w-20 overflow-hidden rounded-lg ring-2 ring-pine"><img src={URL.createObjectURL(file)} alt="Pratinjau" className="h-full w-full object-cover" /><button type="button" onClick={() => setFiles(x => x.filter((_, k) => k !== n))} className="absolute right-1 top-1 rounded bg-black/70 px-1.5 text-xs" aria-label="Buang">✕</button></div>)}
            </div>
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" className="btn-ghost" onClick={() => setOpen(false)} disabled={busy}>Batal</button><button className="btn-primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
        </form>
      </Modal>
      <Confirm open={!!del} title="Hapus produk?" message={`"${del?.name}" akan dihapus dari katalog. Jika sudah pernah disewa, produk hanya disembunyikan.`} onClose={() => setDel(null)} onYes={() => remove(del!)} />
    </div>
  )
}
