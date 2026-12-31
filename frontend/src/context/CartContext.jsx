import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchCart = useCallback(async () => {
    if (!user) {
      setCart(null);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get('/orders/cart/');
      setCart(data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchCart();
  }, [fetchCart]);

  const addToCart = async (foodItemId, quantity = 1, replaceCart = false, targetRestaurant = null) => {
    if (!user) {
      addToast('Please sign in to add items to your cart.', 'info');
      return false;
    }
    let shouldReplaceCart = replaceCart;
    if (
      !shouldReplaceCart
      && targetRestaurant?.id
      && cart?.items?.length
      && String(cart.restaurant) !== String(targetRestaurant.id)
    ) {
      const currentRestaurant = cart.restaurant_name || 'another restaurant';
      const nextRestaurant = targetRestaurant.name || 'this restaurant';
      const confirmed = window.confirm(
        `Your cart contains items from ${currentRestaurant}. A cart can contain items from one restaurant only. Replace it with items from ${nextRestaurant}?`
      );
      if (!confirmed) return false;
      shouldReplaceCart = true;
    }

    try {
      const { data } = await api.post('/orders/cart/', {
        food_item_id: foodItemId,
        quantity,
        replace_cart: shouldReplaceCart,
      });
      setCart(data);
      addToast('Added to cart!');
      return true;
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.requires_replace) {
        if (window.confirm(err.response.data.detail)) {
          return addToCart(foodItemId, quantity, true, targetRestaurant);
        }
        return false;
      }
      addToast(err.response?.data?.detail || 'Could not add item.', 'error');
      return false;
    }
  };

  const updateQuantity = async (itemId, quantity) => {
    try {
      const { data } = await api.patch('/orders/cart/', { item_id: itemId, quantity });
      setCart(data);
      return true;
    } catch (err) {
      addToast(err.response?.data?.detail || 'Failed to update cart.', 'error');
      return false;
    }
  };

  const removeItem = async (itemId) => {
    try {
      const { data } = await api.delete(`/orders/cart/?item_id=${itemId}`);
      setCart(data);
      addToast('Item removed.', 'info');
    } catch {
      addToast('Failed to remove item.', 'error');
    }
  };

  const applyCoupon = async (code) => {
    try {
      const { data } = await api.post('/orders/cart/coupon/', { code });
      setCart(data);
      addToast(code ? `Coupon ${code.toUpperCase()} applied!` : 'Coupon removed.', 'success');
      return true;
    } catch (err) {
      addToast(err.response?.data?.detail || 'Invalid coupon.', 'error');
      return false;
    }
  };

  const itemCount = cart?.summary?.item_count || 0;

  return (
    <CartContext.Provider value={{ cart, loading, itemCount, fetchCart, addToCart, updateQuantity, removeItem, applyCoupon }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
