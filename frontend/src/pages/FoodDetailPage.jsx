import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Clock, Flame, Heart, Minus, Plus, ShoppingBag, Star } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { PageTransition } from '../components/MotionPrimitives';
import { FRONTEND_CATALOG_DEMO } from '../services/localCatalog';
import { formatCurrency } from '../utils/currency';
import { MAX_CART_ITEM_QUANTITY } from '../utils/cart';

export default function FoodDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, toggleWishlist } = useAuth();
  const { addToCart } = useCart();
  const { addToast } = useToast();
  const [item, setItem] = useState(null);
  const [qty, setQty] = useState(1);
  const [spice, setSpice] = useState('Medium');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/products/items/${id}/`)
      .then((res) => setItem(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="max-w-5xl mx-auto px-4 py-20 text-center text-neutral-500">Loading dish...</div>;
  if (!item) return <div className="max-w-5xl mx-auto px-4 py-20 text-center text-neutral-500">Dish not found.</div>;

  const isWishlisted = user?.customer_profile?.wishlist_ids?.includes(item.id);
  const handleAddToCart = async () => {
    const added = await addToCart(item.id, Number(qty), false, { id: item.restaurant, name: item.restaurant_name });
    if (added) navigate('/cart');
  };

  return (
    <PageTransition className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-6 rounded-[2rem] overflow-hidden bg-neutral-100 shadow-xl">
          <img
            src={item.image_url}
            alt={item.name}
            className="w-full h-[380px] sm:h-[460px] object-cover"
          />
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center justify-between">
            <Link to={`/restaurants/${item.restaurant}`} className="text-sm font-bold text-[#FF5A1F] hover:underline">
              {item.restaurant_name}
            </Link>
            <button
              onClick={async () => {
                if (!user) return addToast('Sign in to save favorites.', 'info');
                const res = await toggleWishlist(item.id);
                addToast(res.added ? 'Saved to wishlist!' : 'Removed from wishlist.', 'info');
              }}
              className="p-2.5 rounded-full border border-neutral-200 hover:border-red-300 transition cursor-pointer"
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-red-500 text-red-500' : 'text-neutral-600'}`} />
            </button>
          </div>

          <div>
            <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold mb-2 ${item.is_veg ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
              {item.is_veg ? 'Pure Veg' : 'Non-Veg'}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#141414]">{item.name}</h1>
            <p className="text-neutral-600 mt-3 leading-relaxed">{item.description}</p>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-neutral-600">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" /> {Number(item.rating).toFixed(1)} ({item.total_reviews} reviews)
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100">
              <Clock className="w-4 h-4 text-[#FF5A1F]" /> {item.prep_time_mins} mins prep
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-neutral-100">
              <Flame className="w-4 h-4 text-[#FF5A1F]" /> {item.calories} kcal
            </span>
          </div>

          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">Preference / Spice Level</p>
            <div className="flex gap-2">
              {['Mild', 'Medium', 'Chef Hot'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSpice(lvl)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    spice === lvl ? 'bg-[#141414] text-white border-[#141414]' : 'bg-white text-neutral-700 border-neutral-200'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-neutral-400">Price</p>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[#141414]">{formatCurrency(item.effective_price)}</span>
                {item.discount_price && (
                  <span className="text-sm text-neutral-400 line-through">{formatCurrency(item.price)}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center border border-neutral-200 rounded-full px-2 py-1">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  disabled={qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-1.5 hover:text-[#FF5A1F] disabled:text-neutral-300 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max={MAX_CART_ITEM_QUANTITY}
                  step="1"
                  aria-label="Product quantity"
                  value={qty}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value === '') {
                      setQty('');
                    } else if (/^\d+$/.test(value)) {
                      setQty(Math.min(MAX_CART_ITEM_QUANTITY, Math.max(1, Number(value))));
                    }
                  }}
                  onBlur={() => {
                    if (!Number.isSafeInteger(Number(qty)) || Number(qty) < 1) setQty(1);
                  }}
                  className="w-20 bg-transparent px-1 text-center text-sm font-bold outline-none"
                />
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={qty >= MAX_CART_ITEM_QUANTITY}
                  onClick={() => setQty((q) => Math.min(MAX_CART_ITEM_QUANTITY, Number(q) + 1))}
                  className="p-1.5 hover:text-[#FF5A1F] disabled:text-neutral-300 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button
                disabled={!item.is_available || FRONTEND_CATALOG_DEMO}
                onClick={handleAddToCart}
                aria-label={FRONTEND_CATALOG_DEMO ? 'Cart requires the backend' : 'Add to cart'}
                className="flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#FF5A1F] hover:bg-[#E04810] disabled:bg-neutral-300 text-white font-bold text-sm shadow-lg shadow-[#FF5A1F]/25 transition cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                {FRONTEND_CATALOG_DEMO ? 'Backend required' : item.is_available ? 'Add to Cart' : 'Unavailable'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
