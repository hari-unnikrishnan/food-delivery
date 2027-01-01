import { Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import { MobileInstallPrompt, SplashLogo3D } from './components/SplashLogo3D';
import HomePage from './pages/HomePage';
import RestaurantsPage from './pages/RestaurantsPage';
import RestaurantDetailPage from './pages/RestaurantDetailPage';
import CategoriesPage from './pages/CategoriesPage';
import FoodDetailPage from './pages/FoodDetailPage';
import SearchPage from './pages/SearchPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import OrdersPage from './pages/OrdersPage';
import TrackOrderPage from './pages/TrackOrderPage';
import WishlistPage from './pages/WishlistPage';
import OffersPage from './pages/OffersPage';
import ContactPage from './pages/ContactPage';
import AboutPage from './pages/AboutPage';
import RestaurantDashboard from './pages/RestaurantDashboard';
import DeliveryDashboard from './pages/DeliveryDashboard';
import AdminDashboard from './pages/AdminDashboard';
import InstallAppPrompt from './components/InstallAppPrompt';

const DASHBOARD_PREFIXES = [
  '/restaurant-dashboard',
  '/restaurant/dashboard',
  '/delivery-dashboard',
  '/delivery/dashboard',
  '/admin-dashboard',
  '/admin/dashboard',
];

export default function App() {
  const location = useLocation();
  const isDashboard = DASHBOARD_PREFIXES.some((p) => location.pathname.startsWith(p));

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <SplashLogo3D />
      <MobileInstallPrompt />
      {!isDashboard && <Navbar />}
      {!isDashboard && (
        <div className="bg-[#FFF4EE] px-4 py-2 text-center text-xs font-medium text-[#9B3511]">
          Browser demo: browse, save a wishlist, add to cart, place demo orders, and track them here. Demo payment never charges you; data stays in this browser.
        </div>
      )}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<HomePage />} />
            <Route path="/restaurants" element={<RestaurantsPage />} />
            <Route path="/restaurants/:id" element={<RestaurantDetailPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/food/:id" element={<FoodDetailPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<ProtectedRoute><CheckoutPage /></ProtectedRoute>} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password/:uidb64/:token" element={<ResetPasswordPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
            <Route path="/orders" element={<ProtectedRoute><OrdersPage /></ProtectedRoute>} />
            <Route path="/track/:id" element={<ProtectedRoute><TrackOrderPage /></ProtectedRoute>} />
            <Route path="/wishlist" element={<ProtectedRoute><WishlistPage /></ProtectedRoute>} />
            <Route path="/offers" element={<OffersPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/about" element={<AboutPage />} />

            <Route path="/restaurant/dashboard" element={<ProtectedRoute allowedRoles={['restaurant', 'admin']}><RestaurantDashboard /></ProtectedRoute>} />
            <Route path="/restaurant-dashboard" element={<ProtectedRoute allowedRoles={['restaurant', 'admin']}><RestaurantDashboard /></ProtectedRoute>} />
            <Route path="/delivery/dashboard" element={<ProtectedRoute allowedRoles={['delivery', 'admin']}><DeliveryDashboard /></ProtectedRoute>} />
            <Route path="/delivery-dashboard" element={<ProtectedRoute allowedRoles={['delivery', 'admin']}><DeliveryDashboard /></ProtectedRoute>} />
            <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin-dashboard" element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>} />
          </Routes>
        </AnimatePresence>
      </main>
      {!isDashboard && <Footer />}
      <InstallAppPrompt />
    </div>
  );
}
