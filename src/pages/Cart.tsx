import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export interface CartItem { product_id: string; quantity: number }
interface CartCtx {
  items: CartItem[]; count: number
  add: (productId: string, qty?: number) => void
  setQty: (productId: string, qty: number) => void
  remove: (productIds: string[]) => void
}
const KEY = 'west-trek-cart-v1'
const MAX = 50
const Ctx = createContext<CartCtx>({ items: [], count: 0, add: () => {}, setQty: () => {}, remove: () => {} })
export const useCart = () => useContext(Ctx)

// Keranjang disimpan di browser (localStorage). Data harga/stok selalu diambil ulang dari Supabase saat dibuka.
function load(): CartItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    if (!Array.isArray(v)) return []
    return v.filter(i => i && typeof i.product_id === 'string' && Number.isInteger(i.quantity) && i.quantity > 0)
      .map(i => ({ product_id: i.product_id as string, quantity: Math.min(i.quantity as number, MAX) }))
  } catch { return [] }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(load)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* penyimpanan penuh/diblokir: abaikan */ } }, [items])
  useEffect(() => { // sinkron antar tab
    const h = (e: StorageEvent) => { if (e.key === KEY) setItems(load()) }
    window.addEventListener('storage', h)
    return () => window.removeEventListener('storage', h)
  }, [])
  const add = useCallback((id: string, qty = 1) => setItems(cur => {
    const f = cur.find(i => i.product_id === id)
    return f ? cur.map(i => i.product_id === id ? { ...i, quantity: Math.min(i.quantity + qty, MAX) } : i) : [...cur, { product_id: id, quantity: Math.min(qty, MAX) }]
  }), [])
  const setQty = useCallback((id: string, qty: number) => setItems(cur => cur.map(i => i.product_id === id ? { ...i, quantity: Math.max(1, Math.min(qty, MAX)) } : i)), [])
  const remove = useCallback((ids: string[]) => setItems(cur => cur.filter(i => !ids.includes(i.product_id))), [])
  const value = useMemo(() => ({ items, count: items.length, add, setQty, remove }), [items, add, setQty, remove])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
