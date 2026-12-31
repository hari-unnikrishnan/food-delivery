import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import FoodCard from '../components/FoodCard';
import { CardSkeleton } from '../components/Skeletons';
import { PageTransition } from '../components/MotionPrimitives';

export default function CategoriesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSlug = searchParams.get('cat') || '';
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/products/categories/').then((res) => setCategories(res.data.results || res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const url = activeSlug ? `/products/items/?category=${activeSlug}` : '/products/items/';
    api.get(url)
      .then((res) => { if (active) setItems(res.data.results || res.data); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [activeSlug]);

  return (
    <PageTransition className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-[#141414]">Food Categories</h1>
        <p className="text-sm text-neutral-500 mt-1">Select a category to explore freshly prepared dishes.</p>
      </div>

      <div className="flex flex-wrap gap-3 mb-10">
        <button
          onClick={() => setSearchParams({})}
          className={`px-5 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
            !activeSlug ? 'bg-[#141414] text-white' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
          }`}
        >
          All Dishes
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSearchParams({ cat: cat.slug })}
            className={`px-5 py-2.5 rounded-full text-sm font-semibold transition cursor-pointer ${
              activeSlug === cat.slug ? 'bg-[#FF5A1F] text-white shadow-md shadow-[#FF5A1F]/25' : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => <CardSkeleton key={i} />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((item) => <FoodCard key={item.id} item={item} />)}
        </div>
      )}
    </PageTransition>
  );
}
