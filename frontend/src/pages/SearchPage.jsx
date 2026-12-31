import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import api from '../services/api';
import FoodCard from '../components/FoodCard';
import { CardSkeleton } from '../components/Skeletons';
import { PageTransition } from '../components/MotionPrimitives';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setQuery(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('search', query.trim());
    if (maxPrice) params.set('max_price', maxPrice);
    if (minRating) params.set('min_rating', minRating);
    if (vegOnly) params.set('is_veg', 'true');

    api.get(`/products/items/?${params.toString()}`)
      .then((res) => { if (active) setItems(res.data.results || res.data); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, maxPrice, minRating, vegOnly]);

  return (
    <PageTransition className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-extrabold text-[#141414] mb-6">Search Dishes</h1>

      <div className="bg-[#FFF9F5] p-4 rounded-3xl border border-neutral-100 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSearchParams(e.target.value ? { q: e.target.value } : {});
            }}
            placeholder="Search pizza, biryani, burger..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm outline-none"
          />
        </div>

        <select
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="px-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm"
        >
          <option value="">Any Price</option>
          <option value="12">Under ₹12</option>
          <option value="15">Under ₹15</option>
          <option value="20">Under ₹20</option>
        </select>

        <select
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          className="px-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm"
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5★ & above</option>
          <option value="4.0">4.0★ & above</option>
        </select>

        <label className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-neutral-200 text-sm font-medium cursor-pointer">
          <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="accent-emerald-600" />
          Pure Veg Only
        </label>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-20 bg-neutral-50 rounded-3xl">
          <p className="font-bold text-lg">No dishes match your search</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item) => <FoodCard key={item.id} item={item} />)}
        </div>
      )}
    </PageTransition>
  );
}
