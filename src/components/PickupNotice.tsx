import { Clock } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { pickupParts } from '../lib/utils'
import { JaminanNotice, Modal } from './ui'

export interface OrderInfo { rental_code: string; pickup_at: string | null }

// Ambil kode & jam pengambilan pesanan yang baru dibuat (aman: bila gagal, pesanan tetap berhasil)
export async function loadOrderInfo(id: string): Promise<OrderInfo> {
  const { data } = await supabase.from('rentals').select('rental_code, pickup_at').eq('id', id).maybeSingle()
  return { rental_code: data?.rental_code ?? '', pickup_at: data?.pickup_at ?? null }
}

// Kotak besar: dipakai setelah memesan dan setelah mengirim pembayaran (transfer, QRIS, maupun bayar di tempat)
export function PickupBox({ at, className = '' }: { at?: string | null; className?: string }) {
  if (!at) return null
  const { date, time } = pickupParts(at)
  return (
    <div className={`rounded-xl border border-pine/40 bg-pine/10 p-4 text-sm ${className}`} role="note">
      <p className="flex items-center gap-1.5 font-semibold text-pine"><Clock size={16} />Jam pengambilan barang</p>
      <p className="mt-1 font-display text-4xl font-extrabold">{time}</p>
      <p className="text-bone/80">{date}</p>
      <p className="mt-2 text-xs text-bone/60">Barang dapat diambil 3 jam setelah pemesanan. Berlaku untuk pembayaran transfer, QRIS, maupun bayar di tempat.</p>
    </div>
  )
}

// Satu baris kecil untuk daftar pesanan / pembayaran
export function PickupLine({ at, className = '' }: { at?: string | null; className?: string }) {
  if (!at) return null
  const { date, time } = pickupParts(at)
  return <p className={`flex items-center gap-1.5 text-xs text-pine ${className}`}><Clock size={13} />Jam pengambilan: <b>{time}</b> · {date}</p>
}

export function OrderSuccess({ info, onClose }: { info: OrderInfo | null; onClose: () => void }) {
  return (
    <Modal open={!!info} onClose={onClose} title="Pesanan berhasil diajukan">
      {info && (
        <>
          <p className="text-sm text-bone/70">{info.rental_code ? <>Kode pesanan <b className="text-bone">{info.rental_code}</b>. </> : null}Admin akan segera mengonfirmasi pesananmu.</p>
          <PickupBox at={info.pickup_at} className="mt-4" />
          <JaminanNotice className="mt-4" />
          <button className="btn-primary mt-5 w-full" onClick={onClose}>Lihat pesanan saya</button>
        </>
      )}
    </Modal>
  )
}
