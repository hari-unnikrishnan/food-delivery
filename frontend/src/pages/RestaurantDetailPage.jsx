import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Clock, MapPin, Phone, Search, Star } from 'lucide-react';
import api from '../services/api';
import FoodCard from '../components/FoodCard';
import { PageTransition } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FRONTEND_CATALOG_DEMO } from '../services/localCatalog';
import { formatCurrency } from '../utils/currency';

export default function RestaurantDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [restaurant, setRestaurant] = useState(null);
  const [menu, setMenu] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [vegOnly, setVegOnly] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [rRes, mRes, revRes] = await Promise.all([
        api.get(`/restaurants/${id}/`),
        api.get(`/products/items/?restaurant=${id}`),
        api.get(`/orders/reviews/?restaurant=${id}`),
      ]);
      setRestaurant(rRes.data);
      setMenu(mRes.data.results || mRes.data);
      setReviews(revRes.data.results || revRes.data);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const submitReview = async (e) => {
    e.preventDefault();
    if (!user) {
      addToast('Please sign in to post a review.', 'info');
      return;
    }
    try {
      await api.post('/orders/reviews/', { restaurant: Number(id), rating: Number(rating), comment });
      addToast('Review submitted!');
      setComment('');
      loadData();
    } catch {
      addToast('Failed to submit review.', 'error');
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-center text-neutral-500">Loading restaurant...</div>;
  }
  if (!restaurant) {
    return <div className="max-w-7xl mx-auto px-4 py-16 text-center text-neutral-500">Restaurant not found.</div>;
  }

  const filteredMenu = menu.filter((item) => {
    if (vegOnly && !item.is_veg) return false;
    if (menuSearch && !item.name.toLowerCase().includes(menuSearch.toLowerCase())) return false;
    return true;
  });

  return (
    <PageTransition>
      <div className="relative h-64 sm:h-80 bg-neutral-900 overflow-hidden">
        <img
          src={restaurant.banner_url || restaurant.image_url}
          alt={restaurant.name}
          className="w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className="absolute bottom-6 left-0 right-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-white">
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <span className={`px-3 py-1 rounded-full text-xs font-bold ${restaurant.is_open ? 'bg-emerald-500' : 'bg-neutral-700'}`}>
              {restaurant.is_open ? 'Open Now' : 'Closed'}
            </span>
            <span className="flex items-center gap-1 bg-white/20 backdrop-blur px-3 py-1 rounded-full text-xs font-bold">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> {Number(restaurant.rating).toFixed(1)} ({restaurant.total_reviews} reviews)
            </span>
            <span className="flex items-center gap-1 bg-white/20 backdrop-blur px-3 py-1 rounded-full text-xs font-bold">
              <Clock className="w-3.5 h-3.5 text-[#FF5A1F]" /> {restaurant.delivery_time_mins} mins • {formatCurrency(restaurant.delivery_fee)} fee
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold">{restaurant.name}</h1>
          <p className="text-sm text-neutral-200 mt-1 max-w-2xl">{restaurant.description}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-neutral-100 mb-8">
          <div className="flex flex-wrap gap-6 text-xs text-neutral-500">
            <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-[#FF5A1F]" /> {restaurant.address}, {restaurant.city}</span>
            <span className="flex items-center gap-1.5"><Phone className="w-4 h-4 text-[#FF5A1F]" /> {restaurant.phone}</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search menu..."
                className="pl-9 pr-3 py-2 rounded-full bg-neutral-100 text-xs outline-none"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold px-3.5 py-2 rounded-full border border-neutral-200 cursor-pointer">
              <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="accent-emerald-600" />
              Veg Only
            </label>
          </div>
        </div>

        <h2 className="text-2xl font-extrabold text-[#141414] mb-6">Menu ({filteredMenu.length})</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {filteredMenu.map((item) => <FoodCard key={item.id} item={item} />)}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-10 border-t border-neutral-100">
          <div className="lg:col-span-5">
            <h3 className="text-xl font-extrabold mb-3">Leave a Review</h3>
            {FRONTEND_CATALOG_DEMO ? (
              <p className="bg-[#FFF9F5] p-6 rounded-3xl border border-neutral-100 text-sm text-neutral-600">
                Reviews are sample data in this frontend demo. Posting reviews requires the backend.
              </p>
            ) : (
              <form onSubmit={submitReview} className="bg-[#FFF9F5] p-6 rounded-3xl border border-neutral-100 space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-600">Rating</label>
                <select
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm"
                >
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-neutral-600">Comment</label>
                <textarea
                  rows={3}
                  required
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="How was the food and delivery?"
                  className="w-full mt-1 px-4 py-2.5 rounded-xl bg-white border border-neutral-200 text-sm outline-none"
                />
              </div>
              <button className="w-full py-3 rounded-xl bg-[#141414] hover:bg-[#FF5A1F] text-white font-bold text-sm transition cursor-pointer">
                Post Review
              </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h3 className="text-xl font-extrabold">Customer Reviews ({reviews.length})</h3>
            {reviews.length === 0 ? (
              <p className="text-sm text-neutral-500">No reviews yet. Be the first to review!</p>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="p-5 rounded-2xl bg-white border border-neutral-100 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm">{rev.username}</span>
                    <span className="flex items-center gap-1 text-xs font-bold text-amber-500">
                      <Star className="w-3.5 h-3.5 fill-amber-400" /> {rev.rating}
                    </span>
                  </div>
                  <p className="text-sm text-neutral-600">{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
