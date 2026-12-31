import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Clock, Heart, MapPin, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/currency';

export default function RestaurantCard({ restaurant, onWishlistChange }) {
  const { user, toggleRestaurantWishlist } = useAuth();
  const { addToast } = useToast();
  const [savingWishlist, setSavingWishlist] = useState(false);
  const isWishlisted = user?.customer_profile?.restaurant_wishlist_ids?.includes(restaurant.id);

  const handleWishlist = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      addToast('Sign in to save restaurants to your wishlist.', 'info');
      return;
    }
    if (savingWishlist) return;

    setSavingWishlist(true);
    try {
      const result = await toggleRestaurantWishlist(restaurant.id);
      addToast(result.added ? 'Restaurant saved to your wishlist.' : 'Restaurant removed from your wishlist.', 'info');
      onWishlistChange?.(result.added);
    } catch {
      addToast('Could not update your restaurant wishlist.', 'error');
    } finally {
      setSavingWishlist(false);
    }
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      className="group bg-white rounded-3xl border border-neutral-100 overflow-hidden shadow-sm hover:shadow-xl hover:shadow-neutral-200/60 transition-shadow"
    >
      <div className="relative">
        <Link to={`/restaurants/${restaurant.id}`} className="block">
          <div className="relative h-48 overflow-hidden bg-neutral-100">
            <img
              src={restaurant.image_url || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&q=80'}
              alt={restaurant.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
            <div className="absolute top-3 left-3 flex items-center gap-1.5">
              <span className={`px-2.5 py-1 rounded-full text-xs font-semibold backdrop-blur-md ${
                restaurant.is_open ? 'bg-emerald-500/90 text-white' : 'bg-neutral-900/80 text-neutral-200'
              }`}>
                {restaurant.is_open ? 'Open Now' : 'Closed'}
              </span>
            </div>
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs font-semibold">
              <span className="flex items-center gap-1 bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-full">
                <Clock className="w-3.5 h-3.5 text-[#FF5A1F]" />
                {restaurant.delivery_time_mins} min
              </span>
              <span className="bg-black/50 backdrop-blur-md px-2.5 py-1 rounded-full">
                {formatCurrency(restaurant.delivery_fee)} delivery
              </span>
            </div>
          </div>

          <div className="p-5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-bold text-lg text-[#141414] group-hover:text-[#FF5A1F] transition truncate">
                {restaurant.name}
              </h3>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#FFF4EE] text-[#FF5A1F] text-xs font-bold shrink-0">
                <Star className="w-3.5 h-3.5 fill-[#FF5A1F]" />
                {Number(restaurant.rating).toFixed(1)}
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-1 truncate">{restaurant.cuisine_tags || restaurant.category_name}</p>
            <p className="text-xs text-neutral-400 mt-2 flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              {restaurant.address}, {restaurant.city}
            </p>
          </div>
        </Link>

        <button
          type="button"
          aria-label={isWishlisted ? `Remove ${restaurant.name} from wishlist` : `Add ${restaurant.name} to wishlist`}
          aria-pressed={Boolean(isWishlisted)}
          disabled={savingWishlist}
          onClick={handleWishlist}
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-neutral-600 shadow-sm backdrop-blur transition hover:scale-105 disabled:cursor-wait"
        >
          <Heart className={`h-5 w-5 transition-colors ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-neutral-600'}`} />
        </button>
      </div>

      <div className="px-5 pb-5">
        <Link
          to={`/restaurants/${restaurant.id}`}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#E04810]"
        >
          Order Now <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </motion.div>
  );
}
