import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { authenticateDemoCustomer, registerDemoCustomer } from '../services/localAuth';

const AuthContext = createContext(null);

const readStoredUser = () => {
  const raw = localStorage.getItem('zc_user') || sessionStorage.getItem('zc_user');
  return raw ? JSON.parse(raw) : null;
};

const clearAllAuth = () => {
  ['zc_access', 'zc_refresh', 'zc_user'].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('zc_access') || sessionStorage.getItem('zc_access');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/auth/profile/');
      setUser(data);
      const storage = localStorage.getItem('zc_access') ? localStorage : sessionStorage;
      storage.setItem('zc_user', JSON.stringify(data));
    } catch {
      clearAllAuth();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (username, password, rememberMe = true) => {
    const account = await authenticateDemoCustomer(username, password);
    clearAllAuth();
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('zc_user', JSON.stringify(account));
    setUser(account);
    return account;
  };

  const register = registerDemoCustomer;

  const logout = () => {
    clearAllAuth();
    setUser(null);
  };

  const toggleWishlist = async (foodItemId) => {
    if (!localStorage.getItem('zc_access') && !sessionStorage.getItem('zc_access')) {
      throw new Error('Wishlist changes require the backend API.');
    }
    const { data } = await api.post('/auth/wishlist/', { food_item_id: foodItemId });
    await refreshMe();
    return data;
  };

  const toggleRestaurantWishlist = async (restaurantId) => {
    if (!localStorage.getItem('zc_access') && !sessionStorage.getItem('zc_access')) {
      throw new Error('Wishlist changes require the backend API.');
    }
    const { data } = await api.post('/auth/wishlist/restaurants/', { restaurant_id: restaurantId });
    await refreshMe();
    return data;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshMe, toggleWishlist, toggleRestaurantWishlist }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
