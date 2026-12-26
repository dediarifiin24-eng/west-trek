import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
// Boleh diisi Publishable Key (sb_publishable_...) atau anon key lama. KEDUANYA aman untuk frontend.
// JANGAN PERNAH memakai Secret Key / service_role di sini.
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

export const isConfigured = Boolean(url && key)
// Keamanan data dijaga oleh RLS di database, bukan oleh key ini.
export const supabase = createClient(url ?? 'https://placeholder.supabase.co', key ?? 'placeholder', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
})
