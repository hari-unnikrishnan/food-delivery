import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import api from '../services/api';
import FoodCard from '../components/FoodCard';
import RestaurantCard from '../components/RestaurantCard';
import { PageTransition } from '../components/MotionPrimitives';
import { useAuth } from '../context/AuthContext';

export default function WishlistPage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      api.get('/auth/wishlist/'),
      api.get('/auth/wishlist/restaurants/'),
    ])
      .then(([foodResponse, restaurantResponse]) => {
        if (!active) return;
        setItems(foodResponse.data);
        setRestaurants(restaurantResponse.data);
        setError('');
      })
      .catch(() => {
        if (active) setError('Could not load your wishlist. Please try again.');
      })
      .finally(() => setLoading(false));
    return () => { active = false; };
  }, [user?.id]);

  return (
    <PageTransition className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-extrabold text-[#141414] mb-8">Your Wishlist</h1>
      {loading ? (
        <p className="text-neutral-500">Loading wishlist...</p>
      ) : error ? (
        <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{error}</p>
      ) : items.length === 0 && restaurants.length === 0 ? (
        <div className="text-center py-20 bg-neutral-50 rounded-3xl">
          <Heart className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="font-bold">Your wishlist is empty</p>
          <p className="text-sm text-neutral-500 mt-1">Tap a heart on a restaurant or dish to save it here.</p>
        </div>
      ) : (
        <div className="space-y-10">
          {restaurants.length > 0 && (
            <section>
              <h2 className="mb-5 text-xl font-extrabold text-[#141414]">Saved Restaurants</h2>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {restaurants.map((restaurant) => (
                  <RestaurantCard
                    key={restaurant.id}
                    restaurant={restaurant}
                    onWishlistChange={(added) => {
                      if (!added) {
                        setRestaurants((current) => current.filter((saved) => saved.id !== restaurant.id));
                      }
                    }}
                  />
                ))}
              </div>
            </section>
          )}
          {items.length > 0 && (
            <section>
              <h2 className="mb-5 text-xl font-extrabold text-[#141414]">Saved Dishes</h2>
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {items.map((item) => <FoodCard key={item.id} item={item} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </PageTransition>
  );
}
