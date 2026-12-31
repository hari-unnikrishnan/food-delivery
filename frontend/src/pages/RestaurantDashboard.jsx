import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  ChefHat,
  Clock,
  DollarSign,
  Package,
  Plus,
  Store,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../components/DashboardLayout';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/currency';

const TABS = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'orders', label: 'Incoming Orders', icon: Package },
  { id: 'menu', label: 'Menu & Inventory', icon: UtensilsCrossed },
  { id: 'profile', label: 'Kitchen Profile', icon: Store },
];

export default function RestaurantDashboard() {
  const { addToast } = useToast();
  const [tab, setTab] = useState('overview');
  const [analytics, setAnalytics] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);
  const [menu, setMenu] = useState([]);
  const [categories, setCategories] = useState([]);

  const [newFood, setNewFood] = useState({
    restaurant: '',
    category: '',
    name: '',
    price: '',
    description: '',
    image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80',
    stock_quantity: 30,
    is_veg: false,
  });

  const loadAll = async () => {
    try {
      const [aRes, rRes, oRes, mRes, cRes] = await Promise.all([
        api.get('/analytics/dashboard/?scope=restaurant'),
        api.get('/restaurants/?mine=true'),
        api.get('/orders/?scope=restaurant'),
        api.get('/products/items/?mine=true'),
        api.get('/products/categories/'),
      ]);
      setAnalytics(aRes.data);
      const rList = rRes.data.results || rRes.data;
      setRestaurants(rList);
      setOrders(oRes.data.results || oRes.data);
      setMenu(mRes.data.results || mRes.data);
      const cList = cRes.data.results || cRes.data;
      setCategories(cList);
      if (rList[0] && !newFood.restaurant) {
        setNewFood((prev) => ({ ...prev, restaurant: rList[0].id, category: cList[0]?.id || '' }));
      }
    } catch {
      addToast('Failed to load kitchen data.', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateOrderStatus = async (orderId, status) => {
    try {
      await api.patch(`/orders/${orderId}/update_status/`, { status });
      addToast(`Order updated to ${status.replace('_', ' ')}`);
      loadAll();
    } catch {
      addToast('Could not update order.', 'error');
    }
  };

  const addFoodItem = async (e) => {
    e.preventDefault();
    try {
      await api.post('/products/items/', newFood);
      addToast('Dish added to menu!');
      setNewFood((prev) => ({ ...prev, name: '', price: '', description: '' }));
      loadAll();
    } catch {
      addToast('Failed to add dish.', 'error');
    }
  };

  const toggleAvailability = async (item) => {
    await api.patch(`/products/items/${item.id}/`, { is_available: !item.is_available });
    loadAll();
  };

  const deleteFood = async (id) => {
    await api.delete(`/products/items/${id}/`);
    addToast('Dish deleted.', 'info');
    loadAll();
  };

  const toggleOpen = async (restId) => {
    await api.patch(`/restaurants/${restId}/toggle_open/`);
    addToast('Restaurant status updated!');
    loadAll();
  };

  return (
    <DashboardLayout
      title="Kitchen Portal"
      subtitle="Manage incoming orders, menu inventory, and kitchen hours."
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && analytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Revenue', val: formatCurrency(analytics.total_revenue), icon: DollarSign },
              { label: 'Total Orders', val: analytics.total_orders, icon: Package },
              { label: 'Pending Queue', val: analytics.pending_orders, icon: Clock },
              { label: 'Active Menu Items', val: analytics.menu_items_count, icon: ChefHat },
            ].map((kpi) => (
              <div key={kpi.label} className="p-5 rounded-3xl bg-white border border-neutral-100 shadow-sm">
                <div className="flex items-center justify-between text-neutral-500 text-xs font-semibold">
                  <span>{kpi.label}</span>
                  <kpi.icon className="w-4 h-4 text-[#FF5A1F]" />
                </div>
                <p className="text-2xl font-extrabold text-[#141414] mt-2">{kpi.val}</p>
              </div>
            ))}
          </div>

          <div className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm">
            <h2 className="font-extrabold text-base mb-4">Top Performing Dishes</h2>
            {analytics.top_items?.length ? (
              <div className="space-y-3">
                {analytics.top_items.map((item) => (
                  <div key={item.name} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span>{item.name}</span>
                      <span>{item.qty} sold • {formatCurrency(item.revenue)}</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-neutral-100 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, item.qty * 12)}%` }}
                        className="h-full bg-[#FF5A1F] rounded-full"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-neutral-500">Orders placed by customers will appear here.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl text-neutral-500">No incoming orders yet.</div>
          ) : (
            orders.map((o) => (
              <div key={o.id} className="p-5 rounded-3xl bg-white border border-neutral-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-sm">{o.order_number}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF4EE] text-[#FF5A1F] uppercase">{o.status}</span>
                  </div>
                  <p className="text-sm font-semibold mt-1">{o.customer_name} • {formatCurrency(o.total_amount)}</p>
                  <p className="text-xs text-neutral-500">{o.items?.map((i) => `${i.quantity}× ${i.food_name}`).join(', ')}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['confirmed', 'preparing', 'ready', 'cancelled'].map((st) => (
                    <button
                      key={st}
                      onClick={() => updateOrderStatus(o.id, st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize border transition cursor-pointer ${
                        o.status === st ? 'bg-[#141414] text-white border-[#141414]' : 'bg-neutral-50 hover:bg-neutral-100 border-neutral-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'menu' && (
        <div className="space-y-8">
          <form onSubmit={addFoodItem} className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3">
            <h2 className="sm:col-span-3 font-extrabold text-base flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#FF5A1F]" /> Add New Dish
            </h2>
            <select required value={newFood.restaurant} onChange={(e) => setNewFood({ ...newFood, restaurant: e.target.value })} className="px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm">
              {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            <select required value={newFood.category} onChange={(e) => setNewFood({ ...newFood, category: e.target.value })} className="px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input required placeholder="Dish Name" value={newFood.name} onChange={(e) => setNewFood({ ...newFood, name: e.target.value })} className="px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
            <input required type="number" step="0.01" placeholder="Price (₹)" value={newFood.price} onChange={(e) => setNewFood({ ...newFood, price: e.target.value })} className="px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
            <input type="number" placeholder="Stock Qty" value={newFood.stock_quantity} onChange={(e) => setNewFood({ ...newFood, stock_quantity: e.target.value })} className="px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
            <label className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm">
              <input type="checkbox" checked={newFood.is_veg} onChange={(e) => setNewFood({ ...newFood, is_veg: e.target.checked })} /> Pure Veg
            </label>
            <input placeholder="Description" value={newFood.description} onChange={(e) => setNewFood({ ...newFood, description: e.target.value })} className="sm:col-span-2 px-3 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
            <button className="py-2.5 rounded-xl bg-[#FF5A1F] text-white text-sm font-bold cursor-pointer">Add Dish</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {menu.map((item) => (
              <div key={item.id} className="p-4 rounded-3xl bg-white border border-neutral-100 flex items-center gap-4">
                <img src={item.image_url} alt={item.name} className="w-16 h-16 rounded-2xl object-cover shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm truncate">{item.name}</p>
                  <p className="text-xs text-neutral-500">{formatCurrency(item.effective_price)} • Stock: {item.stock_quantity}</p>
                </div>
                <button
                  onClick={() => toggleAvailability(item)}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    item.is_available ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-200 text-neutral-600'
                  }`}
                >
                  {item.is_available ? 'In Stock' : 'Paused'}
                </button>
                <button onClick={() => deleteFood(item.id)} className="text-neutral-400 hover:text-red-500 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="space-y-4">
          {restaurants.map((r) => (
            <div key={r.id} className="p-6 rounded-3xl bg-white border border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-extrabold text-lg">{r.name}</h3>
                <p className="text-xs text-neutral-500">{r.address}, {r.city} • {r.phone}</p>
              </div>
              <button
                onClick={() => toggleOpen(r.id)}
                className={`px-5 py-2.5 rounded-full text-xs font-bold cursor-pointer ${
                  r.is_open ? 'bg-emerald-600 text-white' : 'bg-neutral-800 text-white'
                }`}
              >
                {r.is_open ? 'Kitchen Open (Click to Close)' : 'Kitchen Closed (Click to Open)'}
              </button>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
