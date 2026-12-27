export interface Category { id: string; name: string; slug: string; description: string | null }
export interface ProductImage { id: string; product_id: string; image_url: string; storage_path: string | null; sort_order: number }
export interface Product {
  id: string; name: string; slug: string; category_id: string | null; description: string | null
  specifications: string | null; daily_price: number; weekly_price: number | null; total_stock: number
  condition: string | null; size_capacity: string | null; status: 'available' | 'unavailable' | 'maintenance'
  is_published: boolean; categories?: Category | null; product_images?: ProductImage[]
}
export interface Profile { id: string; full_name: string; email: string | null; phone: string | null; address: string | null; role: 'admin' | 'customer'; created_at: string }
export interface RentalItem { id: string; product_id: string; quantity: number; daily_price: number; subtotal: number; products?: { name: string } | null }
export interface Rental {
  id: string; user_id: string; rental_code: string; start_date: string; end_date: string
  status: string; total_price: number; notes: string | null; created_at: string
  rental_items?: RentalItem[]; profiles?: { full_name: string; email: string | null; phone: string | null } | null
}
export interface Payment {
  id: string; rental_id: string; user_id: string; amount: number; payment_method: string
  proof_image: string | null; payment_status: 'pending' | 'paid' | 'rejected'; created_at: string
  rentals?: { rental_code: string; rental_items?: { products?: { name: string } | null }[] } | null; profiles?: { full_name: string } | null
}
export interface Notification { id: string; title: string; message: string; is_read: boolean; created_at: string }
export interface Business { name: string; tagline: string; address: string; whatsapp: string; phone: string; instagram: string; maps_url: string; map_query: string }
export type BankCode = 'BRI' | 'BCA' | 'BNI'
export interface BankSetting {
  code: BankCode; label: string; logo: string; account_number: string; account_holder: string
  use_shared_qris: boolean; qris_image_url: string; enabled: boolean
}
export interface PaymentSettings {
  dp_percent: number; methods: { type: string; label: string; detail: string }[]
  qris_image_url: string; qris_merchant_name: string; banks: BankSetting[]
}
