import { Navigate, useLocation } from 'react-router-dom'
import { ReactNode } from 'react'
import { useAuth } from '../context/Auth'
import { Skeleton } from './ui'

const Wait = () => <div className="mx-auto max-w-3xl space-y-4 px-4 pt-28"><Skeleton className="h-10 w-1/2" /><Skeleton className="h-64" /></div>

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth(); const loc = useLocation()
  if (loading) return <Wait />
  if (!session) return <Navigate to="/masuk" state={{ from: loc.pathname + loc.hash }} replace />
  return <>{children}</>
}
// Ini hanya UX. Keamanan sebenarnya ada di RLS + trigger database.
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { session, profile, loading } = useAuth()
  if (loading || (session && !profile)) return <Wait />
  if (!session) return <Navigate to="/masuk" replace />
  if (profile?.role !== 'admin') return <Navigate to="/akun" replace />
  return <>{children}</>
}
