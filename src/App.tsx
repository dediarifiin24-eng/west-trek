import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Shell from './components/Shell'
import { RequireAdmin, RequireAuth } from './components/Guards'
import { NeedSetup } from './components/ui'
import { isConfigured } from './lib/supabase'
import Home from './pages/Home'
import Catalog from './pages/Catalog'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import { Forgot, Login, Register, ResetPassword } from './pages/Auth'
import { CustomerDashboard, Notifications, Orders, Payments, Profile, customerNav } from './pages/customer/Customer'
import Products from './pages/admin/Products'
import { AdminDashboard, AdminPayments, AdminRentals, Categories, Customers, Reports, SettingsPage, adminNav } from './pages/admin/Admin'

function ScrollTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) setTimeout(() => document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' }), 80)
    else window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}
const Site = ({ children }: { children: React.ReactNode }) => <><Navbar />{children}<Footer /></>

export default function App() {
  if (!isConfigured) return <NeedSetup />
  return (
    <>
      <ScrollTop />
      <Routes>
        <Route path="/" element={<Site><Home /></Site>} />
        <Route path="/produk" element={<Site><Catalog /></Site>} />
        <Route path="/produk/:slug" element={<Site><ProductDetail /></Site>} />
        <Route path="/keranjang" element={<Site><Cart /></Site>} />
        <Route path="/masuk" element={<Login />} />
        <Route path="/daftar" element={<Register />} />
        <Route path="/lupa-password" element={<Forgot />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/akun" element={<RequireAuth><Shell title="Pelanggan" items={customerNav} /></RequireAuth>}>
          <Route index element={<CustomerDashboard />} />
          <Route path="profil" element={<Profile />} />
          <Route path="pesanan" element={<Orders />} />
          <Route path="riwayat" element={<Orders history />} />
          <Route path="pembayaran" element={<Payments />} />
          <Route path="notifikasi" element={<Notifications />} />
        </Route>
        <Route path="/admin" element={<RequireAdmin><Shell title="Admin" items={adminNav} /></RequireAdmin>}>
          <Route index element={<AdminDashboard />} />
          <Route path="produk" element={<Products />} />
          <Route path="kategori" element={<Categories />} />
          <Route path="pesanan" element={<AdminRentals />} />
          <Route path="pelanggan" element={<Customers />} />
          <Route path="pembayaran" element={<AdminPayments />} />
          <Route path="laporan" element={<Reports />} />
          <Route path="pengaturan" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}
