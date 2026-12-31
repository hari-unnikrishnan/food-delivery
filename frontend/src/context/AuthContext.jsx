import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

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
    const { data } = await api.post('/auth/login/', { username, password });
    clearAllAuth();
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('zc_access', data.access);
    storage.setItem('zc_refresh', data.refresh);
    storage.setItem('zc_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const loginWithGoogle = async (credential) => {
    const { data } = await api.post('/auth/google/', { credential });
    clearAllAuth();
    localStorage.setItem('zc_access', data.access);
    localStorage.setItem('zc_refresh', data.refresh);
    localStorage.setItem('zc_user', JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register/', payload);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout/');
    } catch {
      // ignore if token already expired
    }
    clearAllAuth();
    setUser(null);
  };

  const toggleWishlist = async (foodItemId) => {
    const { data } = await api.post('/auth/wishlist/', { food_item_id: foodItemId });
    await refreshMe();
    return data;
  };

  const toggleRestaurantWishlist = async (restaurantId) => {
    const { data } = await api.post('/auth/wishlist/restaurants/', { restaurant_id: restaurantId });
    await refreshMe();
    return data;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, register, logout, refreshMe, toggleWishlist, toggleRestaurantWishlist }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
