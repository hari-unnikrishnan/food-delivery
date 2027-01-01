import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, Plus, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { FRONTEND_CATALOG_DEMO } from '../services/localCatalog';
import { formatCurrency } from '../utils/currency';

export default function FoodCard({ item }) {
  const { user, toggleWishlist } = useAuth();
  const { cart, addToCart } = useCart();
  const { addToast } = useToast();
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();

  const inCartQty = cart?.items?.find((ci) => ci.food_item === item.id)?.quantity || 0;
  const isWishlisted = user?.customer_profile?.wishlist_ids?.includes(item.id);
  const hasDiscount = item.discount_price && Number(item.discount_price) < Number(item.price);

  const handleWishlist = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Sign in to save favorites.', 'info');
      return;
    }
    try {
      const res = await toggleWishlist(item.id);
      addToast(res.added ? 'Saved to wishlist!' : 'Removed from wishlist.', 'info');
    } catch {
      addToast('Could not update wishlist.', 'error');
    }
  };

  const handleAdd = async () => {
    if (FRONTEND_CATALOG_DEMO) {
      addToast('Cart and checkout require the backend; this demo supports browsing only.', 'info');
      return;
    }
    setAdding(true);
    const added = await addToCart(item.id, 1, false, { id: item.restaurant, name: item.restaurant_name });
    if (added) {
      navigate('/cart');
      return;
    }
    setTimeout(() => setAdding(false), 350);
  };

  return (
    <motion.div
      whileHover={{ y: -5 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      className="group bg-white rounded-3xl border border-neutral-100 overflow-hidden shadow-sm hover:shadow-xl hover:shadow-neutral-200/60 transition-shadow flex flex-col"
    >
      <Link to={`/food/${item.id}`} className="relative h-48 bg-neutral-100 overflow-hidden block">
        <img
          loading="lazy"
          src={item.image_url || 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80'}
          alt={item.name}
          className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <motion.button
          whileTap={{ scale: 0.78 }}
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 backdrop-blur flex items-center justify-center shadow-sm hover:scale-110 transition cursor-pointer"
        >
          <Heart className={`w-4 h-4 transition-colors ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-neutral-600'}`} />
        </motion.button>
        <span
          className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide shadow-sm ${
            item.is_veg ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
          }`}
        >
          {item.is_veg ? 'VEG' : 'NON-VEG'}
        </span>
        {hasDiscount && (
          <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-[#FF5A1F] text-white text-[11px] font-bold shadow-sm">
            SAVE {formatCurrency(Number(item.price) - Number(item.discount_price))}
          </span>
        )}
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 mb-1">
            <span className="truncate font-medium">{item.restaurant_name}</span>
            <span className="flex items-center gap-0.5 text-amber-500 font-bold shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400" /> {Number(item.rating).toFixed(1)}
            </span>
          </div>
          <Link to={`/food/${item.id}`} className="font-bold text-[#141414] hover:text-[#FF5A1F] transition line-clamp-1">
            {item.name}
          </Link>
          <p className="text-xs text-neutral-500 mt-1 line-clamp-2 leading-relaxed">{item.description}</p>
        </div>

        <div className="mt-4 pt-3 border-t border-neutral-50 flex items-center justify-between">
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-extrabold text-[#141414]">{formatCurrency(item.effective_price)}</span>
            {hasDiscount && (
              <span className="text-xs text-neutral-400 line-through">{formatCurrency(item.price)}</span>
            )}
          </div>
          <motion.button
            whileTap={{ scale: 0.9 }}
            animate={adding ? { scale: [1, 1.12, 1] } : {}}
            disabled={!item.is_available || FRONTEND_CATALOG_DEMO}
            onClick={handleAdd}
            aria-label={FRONTEND_CATALOG_DEMO ? 'Cart requires the backend' : item.is_available ? `Add ${item.name} to cart` : `${item.name} is sold out`}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-[#FF5A1F]/20 transition hover:bg-[#E04810] disabled:cursor-not-allowed disabled:bg-neutral-300"
          >
            <Plus className="w-3.5 h-3.5" />
            {FRONTEND_CATALOG_DEMO ? 'Browse only' : !item.is_available ? 'Sold Out' : inCartQty > 0 ? `Add more (${inCartQty} in cart)` : 'Add to cart'}
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
