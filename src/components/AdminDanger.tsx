import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useToast } from '../context/Toast'
import { Modal } from './ui'

// Hapus file bukti pembayaran dari penyimpanan (setelah datanya dihapus di database)
export async function removeProofs(paths: (string | null)[] | string | null | undefined) {
  const list = (Array.isArray(paths) ? paths : [paths]).filter((p): p is string => Boolean(p))
  for (let i = 0; i < list.length; i += 100) await supabase.storage.from('payment-proofs').remove(list.slice(i, i + 100))
}

type ResetRpc = 'admin_reset_transactions' | 'admin_reset_payments'

// Panel "Reset ke data awal" — harus mengetik RESET dulu supaya tidak terpencet
export function ResetPanel({ rpc, title, description, buttonText, onDone }: { rpc: ResetRpc; title: string; description: string; buttonText: string; onDone: () => void }) {
  const toast = useToast(); const [open, setOpen] = useState(false); const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false)
  const close = () => { if (!busy) { setOpen(false); setTxt('') } }
  const run = async () => {
    setBusy(true)
    const { data, error } = await supabase.rpc(rpc, { p_confirm: 'RESET' })
    if (error) { setBusy(false); return toast(error.message, 'err') }
    await removeProofs(data as string[] | null)
    setBusy(false); setOpen(false); setTxt(''); toast('Data berhasil direset ke awal'); onDone()
  }
  return (
    <div className="panel mt-8 border-red-500/30 p-5">
      <h2 className="font-display text-2xl font-bold text-red-300">Reset ke data awal</h2>
      <p className="mt-1 text-sm text-bone/70">{description}</p>
      <button type="button" className="btn-danger mt-3" onClick={() => setOpen(true)}>{buttonText}</button>
      <Modal open={open} onClose={close} title={title}>
        <p className="text-sm text-bone/70">{description}</p>
        <p className="mt-3 text-sm font-semibold text-red-300">Tindakan ini tidak bisa dibatalkan.</p>
        <label className="label mt-4" htmlFor="reset-confirm">Ketik <b>RESET</b> untuk melanjutkan</label>
        <input id="reset-confirm" className="input" autoComplete="off" value={txt} onChange={e => setTxt(e.target.value)} placeholder="RESET" />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={close} disabled={busy}>Batal</button>
          <button type="button" className="btn-danger" disabled={txt.trim() !== 'RESET' || busy} onClick={run}>{busy ? 'Menghapus…' : 'Reset sekarang'}</button>
        </div>
      </Modal>
    </div>
  )
}
