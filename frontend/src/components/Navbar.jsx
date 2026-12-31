import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChefHat,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/currency';
import { useCart } from '../context/CartContext';
import api from '../services/api';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const q = searchTerm.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(`/products/items/?search=${encodeURIComponent(q)}`);
        setSuggestions((data.results || data).slice(0, 5));
      } catch {
        setSuggestions([]);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      setShowSuggestions(false);
      navigate(`/search?q=${encodeURIComponent(searchTerm.trim())}`);
      setMobileOpen(false);
    }
  };

  const dashboardLink =
    user?.role === 'admin'
      ? { to: '/admin/dashboard', label: 'Admin ERP', icon: LayoutDashboard }
      : user?.role === 'restaurant'
      ? { to: '/restaurant/dashboard', label: 'Kitchen Portal', icon: ChefHat }
      : user?.role === 'delivery'
      ? { to: '/delivery/dashboard', label: 'Rider App', icon: Truck }
      : null;

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-neutral-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <motion.div
            whileHover={{ rotateY: 18, rotateX: -10, scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 300, damping: 18 }}
            className="w-9 h-9 rounded-xl overflow-hidden shadow-sm shadow-[#FF5A1F]/30"
          >
            <img src={`${import.meta.env.BASE_URL}z-logo.svg`} alt="ZestCraft Z Logo" className="w-full h-full" />
          </motion.div>
          <span className="text-xl font-extrabold tracking-tight text-[#141414]">
            Zest<span className="text-[#FF5A1F]">Craft</span>
          </span>
        </Link>

        <div className="hidden md:block flex-1 max-w-md relative">
          <form onSubmit={handleSearch} className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search dishes, restaurants, cuisines..."
              className="w-full pl-10 pr-4 py-2 bg-neutral-100/80 hover:bg-neutral-100 focus:bg-white border border-transparent focus:border-[#FF5A1F]/40 rounded-full text-sm outline-none transition"
            />
          </form>

          <AnimatePresence>
            {showSuggestions && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-neutral-100 overflow-hidden z-50"
              >
                {suggestions.map((item) => (
                  <Link
                    key={item.id}
                    to={`/food/${item.id}`}
                    onClick={() => setShowSuggestions(false)}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#FFF9F5] transition"
                  >
                    <img src={item.image_url} alt={item.name} className="w-10 h-10 rounded-xl object-cover shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#141414] truncate">{item.name}</p>
                      <p className="text-xs text-neutral-500 truncate">{item.restaurant_name}</p>
                    </div>
                    <span className="text-xs font-bold text-[#FF5A1F]">{formatCurrency(item.effective_price)}</span>
                  </Link>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-neutral-700">
          <Link to="/restaurants" className="hover:text-[#FF5A1F] transition">Restaurants</Link>
          <Link to="/categories" className="hover:text-[#FF5A1F] transition">Categories</Link>
          <Link to="/offers" className="flex items-center gap-1 hover:text-[#FF5A1F] transition">
            <Tag className="w-3.5 h-3.5 text-[#FF5A1F]" /> Offers
          </Link>
          {dashboardLink && (
            <Link
              to={dashboardLink.to}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141414] text-white text-xs font-semibold hover:bg-[#FF5A1F] transition"
            >
              <dashboardLink.icon className="w-3.5 h-3.5" />
              {dashboardLink.label}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {user && (
            <>
              <Link
                to="/wishlist"
                aria-label="Wishlist"
                className="max-[360px]:hidden p-2 rounded-full hover:bg-neutral-100 text-neutral-700 hover:text-[#FF5A1F] transition"
              >
                <Heart className="w-5 h-5" />
              </Link>
              <Link
                to="/orders"
                aria-label="Orders"
                className="hidden sm:flex p-2 rounded-full hover:bg-neutral-100 text-neutral-700 hover:text-[#FF5A1F] transition"
              >
                <Package className="w-5 h-5" />
              </Link>
            </>
          )}

          <Link
            to="/cart"
            className="relative flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FFF4EE] text-[#FF5A1F] font-semibold text-sm hover:bg-[#FF5A1F] hover:text-white transition"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            <AnimatePresence mode="popLayout">
              {itemCount > 0 && (
                <motion.span
                  key={itemCount}
                  initial={{ scale: 0.5 }}
                  animate={{ scale: 1 }}
                  className="min-w-5 h-5 px-1.5 rounded-full bg-[#141414] text-white text-xs flex items-center justify-center"
                >
                  {itemCount}
                </motion.span>
              )}
            </AnimatePresence>
          </Link>

          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/profile"
                className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-neutral-200 hover:border-neutral-300 text-sm font-medium"
              >
                <User className="w-4 h-4 text-[#FF5A1F]" />
                <span className="max-w-24 truncate">{user.first_name || user.username}</span>
              </Link>
              <button
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                aria-label="Logout"
                className="p-2 rounded-full hover:bg-neutral-100 text-neutral-500 hover:text-red-600 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link to="/login" className="px-3.5 py-2 text-sm font-semibold text-neutral-700 hover:text-[#FF5A1F]">
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 rounded-full bg-[#141414] text-white text-sm font-semibold hover:bg-[#FF5A1F] transition"
              >
                Join
              </Link>
            </div>
          )}

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-2 rounded-xl hover:bg-neutral-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="lg:hidden overflow-hidden border-t border-neutral-100 bg-white px-4 py-4 space-y-3"
          >
            <form onSubmit={handleSearch} className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search dishes or kitchens..."
                className="w-full pl-10 pr-4 py-2.5 bg-neutral-100 rounded-xl text-sm outline-none"
              />
            </form>
            <div className="grid grid-cols-2 gap-2 text-sm font-medium">
              <Link to="/restaurants" onClick={() => setMobileOpen(false)} className="p-2.5 rounded-xl bg-neutral-50">Restaurants</Link>
              <Link to="/categories" onClick={() => setMobileOpen(false)} className="p-2.5 rounded-xl bg-neutral-50">Categories</Link>
              <Link to="/offers" onClick={() => setMobileOpen(false)} className="p-2.5 rounded-xl bg-neutral-50">Offers</Link>
              {user && (
                <>
                  <Link to="/wishlist" onClick={() => setMobileOpen(false)} className="p-2.5 rounded-xl bg-neutral-50">Wishlist</Link>
                  <Link to="/orders" onClick={() => setMobileOpen(false)} className="p-2.5 rounded-xl bg-neutral-50">Orders</Link>
                </>
              )}
              {dashboardLink && (
                <Link to={dashboardLink.to} onClick={() => setMobileOpen(false)} className="col-span-2 p-2.5 rounded-xl bg-[#141414] text-white text-center">
                  {dashboardLink.label}
                </Link>
              )}
            </div>
            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between">
              {user ? (
                <>
                  <Link to="/profile" onClick={() => setMobileOpen(false)} className="text-sm font-semibold">
                    {user.username} ({user.role})
                  </Link>
                  <button onClick={() => { logout(); setMobileOpen(false); }} className="text-sm text-red-600 font-semibold">
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="flex gap-2 w-full">
                  <Link to="/login" onClick={() => setMobileOpen(false)} className="flex-1 py-2 text-center rounded-xl border border-neutral-200 text-sm font-semibold">Sign In</Link>
                  <Link to="/register" onClick={() => setMobileOpen(false)} className="flex-1 py-2 text-center rounded-xl bg-[#FF5A1F] text-white text-sm font-semibold">Register</Link>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
