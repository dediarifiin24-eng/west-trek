import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import type { Business, PaymentSettings } from './types'

export const DEFAULT_BUSINESS: Business = {
  name: 'WEST TREK', tagline: 'Outdoors Equipment — Your Safety & Tools',
  address: 'Tamantirto, Kasihan, Bantul, DIY', whatsapp: '6288215581561', phone: '0882-1558-1561',
  instagram: 'west.trek', maps_url: 'https://share.google/Bm3MuKNzoeKg46dBA', map_query: 'Tamantirto Kasihan Bantul'
}
export const DEFAULT_PAYMENT: PaymentSettings = {
  dp_percent: 50, methods: [], qris_image_url: '', qris_merchant_name: 'WEST TREK',
  banks: ['BRI', 'BCA', 'BNI'].map(c => ({
    code: c as 'BRI' | 'BCA' | 'BNI', label: `Bank ${c}`, logo: `/banks/${c.toLowerCase()}.png`,
    account_number: '', account_holder: '', use_shared_qris: true, qris_image_url: '', enabled: false
  }))
}

export function useSetting<T>(key: string, fallback: T): [T, boolean] {
  const [v, setV] = useState<T>(fallback)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    supabase.from('settings').select('value').eq('key', key).maybeSingle().then(({ data }) => {
      if (data?.value) setV({ ...fallback, ...(data.value as T) })
      setLoading(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return [v, loading]
}
export const useBusiness = () => useSetting<Business>('business', DEFAULT_BUSINESS)[0]

export const waLink = (b: Business, text = 'Halo WEST TREK, saya ingin bertanya tentang sewa perlengkapan camping.') =>
  `https://wa.me/${b.whatsapp}?text=${encodeURIComponent(text)}`

export const PRODUCT_SELECT = '*, categories(*), product_images(*)'
export const firstImage = (p: { product_images?: { image_url: string; sort_order: number }[] }) =>
  [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.image_url
