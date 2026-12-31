import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  CreditCard,
  Flame,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Truck,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import RestaurantCard from '../components/RestaurantCard';
import FoodCard from '../components/FoodCard';
import { CardSkeleton } from '../components/Skeletons';
import { PageTransition, ScrollReveal, StaggerGrid, StaggerItem } from '../components/MotionPrimitives';

const TESTIMONIALS = [
  {
    name: 'Priya Nair',
    role: 'Food Enthusiast',
    quote: 'The Truffle Burrata Margherita arrived piping hot in 19 minutes. ZestCraft feels miles ahead of every other delivery app.',
    rating: 5,
  },
  {
    name: 'Daniel Brooks',
    role: 'Product Designer',
    quote: 'Live tracking actually feels transparent, and the curated kitchens mean I never have to scroll through mediocre listings.',
    rating: 5,
  },
  {
    name: 'Meera Krishnan',
    role: 'Restaurant Partner',
    quote: 'Managing our incoming orders and stock inventory from the ZestCraft Kitchen Portal cut our prep delays in half.',
    rating: 5,
  },
];

export default function HomePage() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState([]);
  const [featuredFoods, setFeaturedFoods] = useState([]);
  const [allFoods, setAllFoods] = useState([]);
  const [selectedCat, setSelectedCat] = useState('all');
  const [vegOnly, setVegOnly] = useState(false);
  const [categories, setCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [heroQuery, setHeroQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [rRes, fRes, allRes, cRes, cpRes] = await Promise.all([
          api.get('/restaurants/'),
          api.get('/products/items/?is_featured=true'),
          api.get('/products/items/'),
          api.get('/products/categories/'),
          api.get('/orders/coupons/'),
        ]);
        if (!active) return;
        setRestaurants((rRes.data.results || rRes.data).slice(0, 6));
        setFeaturedFoods((fRes.data.results || fRes.data).slice(0, 8));
        setAllFoods(allRes.data.results || allRes.data);
        setCategories((cRes.data.results || cRes.data).slice(0, 6));
        setCoupons((cpRes.data.results || cpRes.data).slice(0, 3));
      } catch {
        // handled by empty state
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, []);

  const filteredCatalog = allFoods.filter((item) => {
    if (vegOnly && !item.is_veg) return false;
    if (selectedCat !== 'all' && item.category_name !== selectedCat) return false;
    return true;
  });

  const submitHeroSearch = (e) => {
    e.preventDefault();
    navigate(heroQuery.trim() ? `/search?q=${encodeURIComponent(heroQuery.trim())}` : '/restaurants');
  };

  return (
    <PageTransition>
      {/* CINEMATIC HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#FFF9F5] via-white to-[#FFF1E8] pt-10 pb-20 lg:py-20">
        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#FF5A1F]/15 blur-3xl pointer-events-none"
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF4EE] border border-[#FF5A1F]/20 text-[#FF5A1F] text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              Artisanal Kitchens • Delivered in 25 Mins
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#141414] leading-[1.08]">
              Crafted Dishes, <span className="text-[#FF5A1F]">Delivered Hot</span> to Your Table.
            </h1>
            <p className="text-base sm:text-lg text-neutral-600 max-w-xl leading-relaxed">
              Discover chef-driven local kitchens, wood-fired classics, and real-time order tracking — powered by an enterprise kitchen & dispatch platform.
            </p>

            <form onSubmit={submitHeroSearch} className="flex flex-col sm:flex-row gap-3 max-w-lg">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-neutral-400 absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Craving biryani, sourdough pizza, ramen..."
                  className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white border border-neutral-200 shadow-sm focus:border-[#FF5A1F] outline-none text-sm"
                />
              </div>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                type="submit"
                className="px-6 py-3.5 rounded-2xl bg-[#FF5A1F] hover:bg-[#E04810] text-white font-bold text-sm shadow-lg shadow-[#FF5A1F]/25 flex items-center justify-center gap-2 cursor-pointer"
              >
                Explore Food <ArrowRight className="w-4 h-4" />
              </motion.button>
            </form>

            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs font-semibold text-neutral-500">
              <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-[#FF5A1F]" /> 22 min avg delivery</span>
              <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-600" /> Sandbox-safe checkout</span>
              <span className="flex items-center gap-1.5"><Truck className="w-4 h-4 text-[#FF5A1F]" /> Live route tracking</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.1 }}
            className="lg:col-span-6 relative"
          >
            <div className="relative rounded-[2.25rem] overflow-hidden shadow-2xl shadow-neutral-900/15 border-4 border-white">
              <img
                src="https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&q=85"
                alt="Gourmet spread"
                className="w-full h-[360px] sm:h-[440px] object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between text-white">
                <div>
                  <p className="text-xs uppercase tracking-wider text-orange-300 font-bold">Chef Spotlight</p>
                  <p className="text-lg font-bold">Saffron & Ember • Forno Vivo</p>
                </div>
                <Link
                  to="/restaurants"
                  className="px-4 py-2 rounded-full bg-white text-[#141414] text-xs font-bold hover:bg-[#FF5A1F] hover:text-white transition"
                >
                  Order Now
                </Link>
              </div>
            </div>

            <motion.div
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
              className="hidden sm:flex absolute -bottom-5 -left-5 bg-white rounded-2xl p-3.5 shadow-xl border border-neutral-100 items-center gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Star className="w-5 h-5 fill-emerald-500" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-[#141414]">4.9 ★ Platform Rating</p>
                <p className="text-[11px] text-neutral-500">2,400+ verified reviews</p>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* FOOD CATEGORIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <ScrollReveal>
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#FF5A1F]">Curated Cravings</p>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141414] mt-1">Browse by Category</h2>
            </div>
            <Link to="/categories" className="text-sm font-semibold text-[#FF5A1F] hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/categories?cat=${cat.slug}`}
                className="group bg-[#FFF9F5] hover:bg-white rounded-3xl p-3 border border-neutral-100 hover:border-[#FF5A1F]/30 hover:shadow-lg transition text-center"
              >
                <div className="h-24 rounded-2xl overflow-hidden mb-3 bg-neutral-100">
                  <img
                    loading="lazy"
                    src={cat.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&q=80'}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500"
                  />
                </div>
                <p className="text-sm font-bold text-[#141414] group-hover:text-[#FF5A1F] transition">{cat.name}</p>
              </Link>
            ))}
          </div>
        </ScrollReveal>
      </section>

      {/* SIGN IN & ORDER FLOW CARDS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="p-5 rounded-3xl bg-[#FFF9F5] border border-neutral-100 flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#FF5A1F] text-white flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-sm text-[#141414]">1. Add Dishes to Cart</p>
              <p className="text-xs text-neutral-500 mt-0.5">Tap + Add on any dish card below</p>
            </div>
          </div>
          <div className="p-5 rounded-3xl bg-[#FFF9F5] border border-neutral-100 flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-[#141414] text-white flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-sm text-[#141414]">2. Pay Your Way</p>
              <p className="text-xs text-neutral-500 mt-0.5">GPay / UPI, QR, RuPay/Visa, or COD</p>
            </div>
          </div>
          <div className="p-5 rounded-3xl bg-[#FFF9F5] border border-neutral-100 flex items-center gap-4">
            <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="font-extrabold text-sm text-[#141414]">3. Live Map Tracking</p>
              <p className="text-xs text-neutral-500 mt-0.5">Watch your bike rider in real time</p>
            </div>
          </div>
        </div>

        {!user && (
          <div className="p-6 rounded-3xl bg-[#141414] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-extrabold text-lg">Sign in to start ordering &amp; tracking</p>
              <p className="text-xs text-neutral-400 mt-0.5">Use your account or Google Sign-In to save your cart, apply coupons, and place orders.</p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Link to="/login" className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF5A1F] hover:bg-[#E04810] text-white text-xs font-bold transition">
                <LogIn className="w-4 h-4" /> Sign In
              </Link>
              <Link to="/register" className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition">
                Create Account
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* FULL MENU / ALL PRODUCTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#FF5A1F]">Full Menu Catalog</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141414] mt-1">All Dishes ({filteredCatalog.length})</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedCat('all')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                selectedCat === 'all' ? 'bg-[#141414] text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCat(cat.name)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  selectedCat === cat.name ? 'bg-[#FF5A1F] text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                }`}
              >
                {cat.name}
              </button>
            ))}
            <label className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-neutral-200 text-xs font-bold cursor-pointer">
              <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="accent-emerald-600" />
              Veg Only
            </label>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => <CardSkeleton key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredCatalog.map((item) => (
              <FoodCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* FEATURED DISHES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#FF5A1F] flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" /> Best Sellers
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141414] mt-1">Signature Dishes</h2>
          </div>
          <Link to="/search" className="text-sm font-semibold text-[#FF5A1F] hover:underline flex items-center gap-1">
            Explore Menu <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[...Array(4)].map((_, i) => <CardSkeleton key={i} />)}
          </div>
        ) : (
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredFoods.map((item) => (
              <StaggerItem key={item.id}>
                <FoodCard item={item} />
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </section>

      {/* OFFERS BANNER */}
      {coupons.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <ScrollReveal className="rounded-[2rem] bg-[#141414] text-white p-8 sm:p-10 relative overflow-hidden">
            <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-[#FF5A1F]/25 blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF5A1F]">
                  <Tag className="w-3.5 h-3.5" /> Limited Time Deals
                </span>
                <h3 className="text-2xl sm:text-3xl font-extrabold mt-2">Save Big on Your Next Feast</h3>
                <p className="text-neutral-400 text-sm mt-1">Apply these verified promo codes directly in your cart.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {coupons.map((c) => (
                  <Link
                    key={c.id}
                    to="/offers"
                    className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 transition"
                  >
                    <p className="font-mono font-extrabold text-[#FF5A1F] text-sm">{c.code}</p>
                    <p className="text-xs text-neutral-300 mt-1 line-clamp-2">{c.description}</p>
                  </Link>
                ))}
              </div>
            </div>
          </ScrollReveal>
        </section>
      )}

      {/* TOP RESTAURANTS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#FF5A1F]">Top Kitchens</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141414] mt-1">Popular Restaurants</h2>
          </div>
          <Link to="/restaurants" className="text-sm font-semibold text-[#FF5A1F] hover:underline flex items-center gap-1">
            All Restaurants <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => <CardSkeleton key={i} />)}
          </div>
        ) : (
          <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map((r) => (
              <StaggerItem key={r.id}>
                <RestaurantCard restaurant={r} />
              </StaggerItem>
            ))}
          </StaggerGrid>
        )}
      </section>

      {/* TESTIMONIALS */}
      <section className="bg-[#FFF9F5] py-16 mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="text-center max-w-2xl mx-auto mb-10">
            <p className="text-xs font-bold uppercase tracking-widest text-[#FF5A1F]">Loved by Foodies & Kitchens</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141414] mt-1">What Our Community Says</h2>
          </ScrollReveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t) => (
              <div key={t.name} className="bg-white rounded-3xl p-6 border border-neutral-100 shadow-sm">
                <div className="flex gap-1 text-amber-400 mb-3">
                  {[...Array(t.rating)].map((_, i) => <Star key={i} className="w-4 h-4 fill-amber-400" />)}
                </div>
                <p className="text-sm text-neutral-600 leading-relaxed mb-4">"{t.quote}"</p>
                <p className="font-bold text-sm text-[#141414]">{t.name}</p>
                <p className="text-xs text-neutral-400">{t.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PageTransition>
  );
}
