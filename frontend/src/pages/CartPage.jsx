import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { PageTransition } from '../components/MotionPrimitives';
import { formatCurrency } from '../utils/currency';
import { MAX_CART_ITEM_QUANTITY } from '../utils/cart';

function CartQuantityInput({ item, updateQuantity }) {
  const [quantity, setQuantity] = useState(String(item.quantity));

  useEffect(() => {
    setQuantity(String(item.quantity));
  }, [item.quantity]);

  const saveQuantity = async () => {
    const nextQuantity = Number(quantity);
    if (!Number.isSafeInteger(nextQuantity) || nextQuantity < 1 || nextQuantity > MAX_CART_ITEM_QUANTITY) {
      setQuantity(String(item.quantity));
      return;
    }
    if (nextQuantity !== item.quantity) {
      const saved = await updateQuantity(item.id, nextQuantity);
      if (!saved) setQuantity(String(item.quantity));
    }
  };

  return (
    <div className="flex items-center border border-neutral-200 rounded-full px-2 py-1">
      <button
        type="button"
        aria-label={`Decrease ${item.food_item_detail?.name} quantity`}
        disabled={item.quantity <= 1}
        onClick={() => updateQuantity(item.id, item.quantity - 1)}
        className="p-1 hover:text-[#FF5A1F] disabled:text-neutral-300 disabled:cursor-not-allowed"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min="1"
        max={MAX_CART_ITEM_QUANTITY}
        step="1"
        aria-label={`${item.food_item_detail?.name} quantity`}
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        onBlur={saveQuantity}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="w-20 bg-transparent px-1 text-center text-sm font-bold outline-none"
      />
      <button
        type="button"
        aria-label={`Increase ${item.food_item_detail?.name} quantity`}
        disabled={item.quantity >= MAX_CART_ITEM_QUANTITY}
        onClick={() => updateQuantity(item.id, item.quantity + 1)}
        className="p-1 hover:text-[#FF5A1F] disabled:text-neutral-300 disabled:cursor-not-allowed"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export default function CartPage() {
  const { user } = useAuth();
  const { cart, loading, updateQuantity, removeItem, applyCoupon } = useCart();
  const [couponCode, setCouponCode] = useState('');
  const navigate = useNavigate();

  if (!user) {
    return (
      <PageTransition className="max-w-3xl mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-14 h-14 text-neutral-300 mx-auto mb-4" />
        <h1 className="text-2xl font-extrabold mb-2">Sign in to view your cart</h1>
        <p className="text-sm text-neutral-500 mb-6">Your cart is synced securely with your ZestCraft account.</p>
        <Link to="/login" className="px-6 py-3 rounded-full bg-[#FF5A1F] text-white font-bold text-sm">
          Sign In
        </Link>
      </PageTransition>
    );
  }

  if (loading && !cart) {
    return <div className="max-w-5xl mx-auto px-4 py-20 text-center text-neutral-500">Loading cart...</div>;
  }

  const items = cart?.items || [];
  if (items.length === 0) {
    return (
      <PageTransition className="max-w-3xl mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-14 h-14 text-neutral-300 mx-auto mb-4" />
        <h1 className="text-2xl font-extrabold mb-2">Your cart is empty</h1>
        <p className="text-sm text-neutral-500 mb-6">Explore top restaurants and add signature dishes to begin.</p>
        <Link to="/restaurants" className="px-6 py-3 rounded-full bg-[#141414] hover:bg-[#FF5A1F] text-white font-bold text-sm transition">
          Browse Restaurants
        </Link>
      </PageTransition>
    );
  }

  const summary = cart.summary;

  return (
    <PageTransition className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-extrabold text-[#141414] mb-2">Your Cart</h1>
      <p className="text-sm text-neutral-500 mb-2">Ordering from <span className="font-bold text-[#FF5A1F]">{cart.restaurant_name}</span></p>
      <p className="text-xs text-neutral-400 mb-8">Enter a quantity directly, up to 1,000,000,000 per product. Stock availability is checked at checkout.</p>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          {items.map((ci) => (
            <div key={ci.id} className="flex items-center gap-4 p-4 rounded-3xl bg-white border border-neutral-100 shadow-sm">
              <img
                src={ci.food_item_detail?.image_url}
                alt={ci.food_item_detail?.name}
                className="w-20 h-20 rounded-2xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-[#141414] truncate">{ci.food_item_detail?.name}</h3>
                <p className="text-xs text-neutral-500 mt-0.5">{formatCurrency(ci.food_item_detail?.effective_price)} each</p>
              </div>
              <CartQuantityInput item={ci} updateQuantity={updateQuantity} />
              <div className="text-right min-w-16">
                <p className="font-extrabold text-sm">{formatCurrency(ci.line_total)}</p>
                <button onClick={() => removeItem(ci.id)} className="text-neutral-400 hover:text-red-500 mt-1 cursor-pointer">
                  <Trash2 className="w-4 h-4 inline" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <div className="p-6 rounded-3xl bg-[#FFF9F5] border border-neutral-100 space-y-4">
            <h2 className="font-extrabold text-lg">Order Summary</h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                applyCoupon(couponCode);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Tag className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Promo code (e.g. FIRST50)"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-neutral-200 text-xs outline-none uppercase"
                />
              </div>
              <button className="px-4 py-2.5 rounded-xl bg-[#141414] text-white text-xs font-bold cursor-pointer">
                Apply
              </button>
            </form>

            {cart.coupon_code && (
              <div className="flex items-center justify-between text-xs bg-emerald-50 text-emerald-700 px-3 py-2 rounded-xl font-semibold">
                <span>Applied: {cart.coupon_code}</span>
                <button onClick={() => applyCoupon('')} className="underline cursor-pointer">Remove</button>
              </div>
            )}

            <div className="space-y-2 text-sm pt-2 border-t border-neutral-200/70">
              <div className="flex justify-between text-neutral-600"><span>Subtotal</span><span>{formatCurrency(summary.subtotal)}</span></div>
              {Number(summary.discount_amount) > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold"><span>Discount</span><span>-{formatCurrency(summary.discount_amount)}</span></div>
              )}
              <div className="flex justify-between text-neutral-600"><span>Taxes (8%)</span><span>{formatCurrency(summary.tax_amount)}</span></div>
              <div className="flex justify-between text-neutral-600"><span>Delivery Fee</span><span>{formatCurrency(summary.delivery_fee)}</span></div>
              <div className="flex justify-between text-lg font-extrabold text-[#141414] pt-2 border-t border-neutral-200">
                <span>Total</span><span>{formatCurrency(summary.total_amount)}</span>
              </div>
            </div>

            <button
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 rounded-2xl bg-[#FF5A1F] hover:bg-[#E04810] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF5A1F]/25 transition cursor-pointer"
            >
              Proceed to Checkout <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
