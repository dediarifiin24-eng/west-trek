import { createContext, useContext, useState, useCallback, ReactNode } from 'react'

type T = { id: number; msg: string; kind: 'ok' | 'err' }
const Ctx = createContext<(msg: string, kind?: 'ok' | 'err') => void>(() => {})
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([])
  const push = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random()
    setItems(x => [...x, { id, msg, kind }])
    setTimeout(() => setItems(x => x.filter(i => i.id !== id)), 4200)
  }, [])
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" role="status" aria-live="polite">
        {items.map(t => (
          <div key={t.id} className={`slidein rounded-xl border px-4 py-3 text-sm shadow-xl backdrop-blur ${t.kind === 'ok' ? 'border-pine/40 bg-moss/95 text-bone' : 'border-red-400/40 bg-red-950/90 text-red-100'}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}
