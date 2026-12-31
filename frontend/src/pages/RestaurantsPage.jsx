import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import api from '../services/api';
import RestaurantCard from '../components/RestaurantCard';
import { CardSkeleton } from '../components/Skeletons';
import { PageTransition } from '../components/MotionPrimitives';

export default function RestaurantsPage() {
  const [restaurants, setRestaurants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [minRating, setMinRating] = useState('');
  const [openOnly, setOpenOnly] = useState(false);

  useEffect(() => {
    api.get('/restaurants/categories/').then((res) => setCategories(res.data.results || res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category) params.set('category', category);
    if (minRating) params.set('min_rating', minRating);
    if (openOnly) params.set('is_open', 'true');

    api.get(`/restaurants/?${params.toString()}`)
      .then((res) => { if (active) setRestaurants(res.data.results || res.data); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, category, minRating, openOnly]);

  return (
    <PageTransition className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-[#141414]">Explore Restaurants</h1>
        <p className="text-neutral-500 text-sm mt-1">Filter curated local kitchens by cuisine, rating, and availability.</p>
      </div>

      <div className="bg-[#FFF9F5] p-4 rounded-3xl border border-neutral-100 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search restaurant or city..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm outline-none focus:border-[#FF5A1F]"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm outline-none"
        >
          <option value="">All Cuisines</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>

        <select
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          className="px-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm outline-none"
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5★ & above</option>
          <option value="4.0">4.0★ & above</option>
        </select>

        <label className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm font-medium cursor-pointer">
          <SlidersHorizontal className="w-4 h-4 text-[#FF5A1F]" />
          <input type="checkbox" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} className="accent-[#FF5A1F]" />
          <span>Open Now Only</span>
        </label>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="text-center py-20 bg-neutral-50 rounded-3xl">
          <p className="text-lg font-bold text-[#141414]">No matching restaurants found</p>
          <p className="text-sm text-neutral-500 mt-1">Try clearing a filter or searching another cuisine.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {restaurants.map((r) => <RestaurantCard key={r.id} restaurant={r} />)}
        </div>
      )}
    </PageTransition>
  );
}
