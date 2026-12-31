import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CreditCard,
  Database,
  DollarSign,
  Download,
  FileText,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  RefreshCw,
  Store,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import DashboardLayout from '../components/DashboardLayout';
import DatabaseManager from '../components/DatabaseManager';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { formatCurrency } from '../utils/currency';
import { downloadAllOrdersPdf, downloadOrderInvoicePdf } from '../utils/invoicePdf';

const TABS = [
  { id: 'overview', label: 'ERP Analytics', icon: BarChart3 },
  { id: 'database', label: 'Database Manager', icon: Database },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'delivery', label: 'Delivery Operations', icon: Truck },
  { id: 'restaurants', label: 'Restaurants', icon: Store },
  { id: 'users', label: 'Users & Roles', icon: Users },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'coupons', label: 'Coupons', icon: Tag },
];

const STATUS_COLORS = {
  pending: 'bg-amber-400',
  uncompleted: 'bg-sky-500',
  completed: 'bg-emerald-500',
  cancelled: 'bg-rose-500',
};

async function fetchAllPages(path) {
  const items = [];
  let query = '';
  do {
    const { data } = await api.get(`${path}${query}`);
    if (Array.isArray(data)) return data;
    items.push(...(data.results || []));
    query = data.next ? new URL(data.next, window.location.origin).search : '';
  } while (query);
  return items;
}

export default function AdminDashboard() {
  const { addToast } = useToast();
  const { user } = useAuth();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [restaurantCategories, setRestaurantCategories] = useState([]);
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [deliveryAssignments, setDeliveryAssignments] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState('');
  const [creatingRestaurant, setCreatingRestaurant] = useState(false);
  const [confirmingPaymentId, setConfirmingPaymentId] = useState(null);
  const [newRestaurant, setNewRestaurant] = useState({
    owner: '',
    category: '',
    name: '',
    address: '',
    city: '',
    state: '',
    phone: '',
    email: '',
  });
  const [newCoupon, setNewCoupon] = useState({ code: '', description: '', discount_type: 'percent', discount_value: '15', min_order_amount: '15' });

  const loadAll = useCallback(async (quiet = false) => {
    if (!quiet) setRefreshing(true);
    try {
      const [sRes, oRes, rRes, uRes, pRes, cRes, rcRes, [partners, assignments]] = await Promise.all([
        api.get('/analytics/dashboard/?scope=admin'),
        api.get('/orders/'),
        api.get('/restaurants/'),
        api.get('/auth/users/'),
        api.get('/payments/'),
        api.get('/orders/coupons/'),
        api.get('/restaurants/categories/'),
        Promise.all([
          fetchAllPages('/delivery/partners/'),
          fetchAllPages('/delivery/assignments/'),
        ]),
      ]);
      setStats(sRes.data);
      setOrders(oRes.data.results || oRes.data);
      setRestaurants(rRes.data.results || rRes.data);
      setRestaurantCategories(rcRes.data.results || rcRes.data);
      setUsers(uRes.data.results || uRes.data);
      setPayments(pRes.data.results || pRes.data);
      setCoupons(cRes.data.results || cRes.data);
      setDeliveryPartners(partners);
      setDeliveryAssignments(assignments);
      setLastUpdated(new Date());
      setRefreshError('');
    } catch {
      setRefreshError('Could not refresh dashboard data. Showing the most recently loaded results.');
      if (!quiet) addToast('Could not refresh ERP data. Check your admin session and backend connection.', 'error');
    } finally {
      if (!quiet) setRefreshing(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadAll();
    const timer = window.setInterval(() => loadAll(true), 30000);
    return () => window.clearInterval(timer);
  }, [loadAll]);

  const toggleApproveRestaurant = async (id) => {
    await api.patch(`/restaurants/${id}/approve/`);
    addToast('Restaurant approval updated.');
    loadAll();
  };

  const createRestaurant = async (event) => {
    event.preventDefault();
    setCreatingRestaurant(true);
    try {
      await api.post('/restaurants/', {
        ...newRestaurant,
        owner: Number(newRestaurant.owner),
        category: Number(newRestaurant.category),
      });
      addToast('Restaurant added successfully.', 'success');
      setNewRestaurant({
        owner: '',
        category: '',
        name: '',
        address: '',
        city: '',
        state: '',
        phone: '',
        email: '',
      });
      await loadAll();
    } catch (error) {
      const responseData = error.response?.data || {};
      const fieldError = Object.values(responseData).flat().find((message) => typeof message === 'string');
      addToast(responseData.detail || fieldError || 'Could not add restaurant.', 'error');
    } finally {
      setCreatingRestaurant(false);
    }
  };

  const toggleUserActive = async (id) => {
    await api.patch(`/auth/users/${id}/toggle_active/`);
    addToast('User status updated.');
    loadAll();
  };

  const createCoupon = async (e) => {
    e.preventDefault();
    try {
      await api.post('/orders/coupons/', newCoupon);
      addToast('Coupon created!');
      setNewCoupon({ code: '', description: '', discount_type: 'percent', discount_value: '15', min_order_amount: '15' });
      loadAll();
    } catch {
      addToast('Could not create coupon.', 'error');
    }
  };

  const confirmDirectUpiPayment = async (payment) => {
    if (!window.confirm(`Confirm that ${formatCurrency(payment.amount)} was received for order ${payment.order_number}?`)) return;
    setConfirmingPaymentId(payment.id);
    try {
      await api.post(`/orders/${payment.order}/confirm_manual_payment/`);
      addToast(`Payment confirmed for order ${payment.order_number}.`, 'success');
      await loadAll(true);
    } catch (error) {
      addToast(error.response?.data?.detail || 'Could not confirm payment.', 'error');
    } finally {
      setConfirmingPaymentId(null);
    }
  };

  const orderTotal = Number(stats?.total_orders) || 0;
  const busiestStatus = Math.max(1, ...(stats?.orders_by_status || []).map((row) => Number(row.count) || 0));
  const activeDeliveryCount = deliveryAssignments.filter((assignment) =>
    ['accepted', 'picked_up', 'in_transit'].includes(assignment.status),
  ).length;
  const onlineRiderCount = deliveryPartners.filter((partner) => partner.is_available && partner.is_approved).length;
  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5);
  const activeAssignmentsFor = (partnerId) => deliveryAssignments.filter(
    (assignment) => String(assignment.partner) === String(partnerId)
      && ['accepted', 'picked_up', 'in_transit'].includes(assignment.status),
  );
  const restaurantOwners = users.filter((account) => account.role === 'restaurant' && account.is_active);

  return (
    <DashboardLayout
      title="Admin ERP"
      subtitle="Platform-wide analytics, restaurant approvals, payments, and role management."
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {tab === 'overview' && (
        <div className="space-y-6">
          <section className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#111827] via-[#172033] to-[#3a1c17] p-6 text-white shadow-xl sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-32 -z-10 h-80 w-80 rounded-full bg-[#FF5A1F]/30 blur-3xl" />
            <div className="pointer-events-none absolute bottom-[-8rem] right-1/3 -z-10 h-56 w-56 rounded-full bg-sky-400/10 blur-3xl" />
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-orange-100">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  Live platform overview
                </div>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  Welcome back{user?.first_name ? `, ${user.first_name}` : ''}.
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">
                  Your operations at a glance: orders, restaurant partners, revenue, and delivery activity.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-xs text-slate-300">
                  <p>{new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p>
                  <p className="mt-1 text-slate-400">
                    {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Loading live data'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => loadAll()}
                  disabled={refreshing}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:cursor-wait disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                  {refreshing ? 'Refreshing' : 'Refresh'}
                </button>
              </div>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className={`h-4 w-4 ${refreshError ? 'text-amber-300' : 'text-emerald-400'}`} />
                {refreshError ? 'Refresh issue · showing last loaded data' : lastUpdated ? 'Dashboard data is up to date' : 'Loading dashboard data'}
              </span>
              <span className="text-slate-500">Dashboard refreshes every 30 seconds</span>
            </div>
          </section>

          {refreshError && (
            <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {refreshError}
            </div>
          )}

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Platform revenue', value: stats ? formatCurrency(stats.total_revenue) : '—', note: 'Total from non-cancelled orders', icon: DollarSign, tone: 'bg-orange-50 text-[#E84E16]' },
              { label: 'Total orders', value: stats?.total_orders ?? '—', note: `${activeDeliveryCount} deliveries currently active`, icon: Package, tone: 'bg-sky-50 text-sky-700' },
              { label: 'Restaurants', value: stats?.total_restaurants ?? '—', note: 'Restaurant partners on the platform', icon: Store, tone: 'bg-violet-50 text-violet-700' },
              { label: 'Registered users', value: stats?.total_users ?? '—', note: `${onlineRiderCount} approved riders online`, icon: Users, tone: 'bg-emerald-50 text-emerald-700' },
            ].map((card, index) => (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.06 }}
                className="group rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-neutral-500">{card.label}</p>
                    <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#141414]">{card.value}</p>
                  </div>
                  <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${card.tone}`}>
                    <card.icon className="h-5 w-5" />
                  </span>
                </div>
                <p className="mt-4 border-t border-neutral-100 pt-3 text-xs text-neutral-500">{card.note}</p>
              </motion.div>
            ))}
          </section>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h3 className="font-extrabold text-[#141414]">Order activity</h3>
                  <p className="mt-1 text-xs text-neutral-500">Pending, completed, uncompleted, and cancelled orders</p>
                </div>
                <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-bold text-neutral-600">{orderTotal} total</span>
              </div>
              {stats?.orders_by_status?.length ? (
                <div className="space-y-4">
                  {stats.orders_by_status.map((row) => {
                    const count = Number(row.count) || 0;
                    const percentage = orderTotal ? (count / orderTotal) * 100 : 0;
                    return (
                      <div key={row.status}>
                        <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                          <span className="flex items-center gap-2 font-semibold capitalize text-neutral-700">
                            <span className={`h-2.5 w-2.5 rounded-full ${STATUS_COLORS[row.status] || 'bg-neutral-400'}`} />
                            {row.status.replaceAll('_', ' ')}
                          </span>
                          <span className="font-bold text-neutral-600">{count} <span className="font-normal text-neutral-400">· {percentage.toFixed(0)}%</span></span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-neutral-100">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, (count / busiestStatus) * 100)}%` }}
                            transition={{ duration: 0.6 }}
                            className={`h-full rounded-full ${STATUS_COLORS[row.status] || 'bg-[#FF5A1F]'}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl bg-neutral-50 px-4 py-8 text-center text-sm text-neutral-500">
                  {stats ? 'No orders have been placed yet.' : 'Loading order activity…'}
                </div>
              )}
            </div>

            <div className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <h3 className="font-extrabold text-[#141414]">Operations pulse</h3>
                <p className="mt-1 text-xs text-neutral-500">Quick links into your live operations</p>
              </div>
              <div className="space-y-3">
                {[
                  { id: 'delivery', title: 'Delivery operations', detail: `${activeDeliveryCount} active · ${onlineRiderCount} riders online`, icon: Truck, tone: 'bg-orange-50 text-[#E84E16]' },
                  { id: 'orders', title: 'Order management', detail: `${orders.length} recent orders loaded`, icon: Package, tone: 'bg-sky-50 text-sky-700' },
                  { id: 'restaurants', title: 'Restaurant partners', detail: `${restaurants.filter((restaurant) => !restaurant.is_approved).length} pending approvals`, icon: Store, tone: 'bg-violet-50 text-violet-700' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-neutral-100 p-3.5 text-left transition hover:border-neutral-200 hover:bg-neutral-50"
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${item.tone}`}>
                      <item.icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-[#141414]">{item.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-neutral-500">{item.detail}</span>
                    </span>
                    <span className="text-neutral-300">→</span>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#F7F8FA] px-4 py-3 text-xs">
                <span className="font-semibold text-neutral-600">Approved riders online</span>
                <span className="font-extrabold text-emerald-700">{onlineRiderCount} / {deliveryPartners.length}</span>
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="font-extrabold text-[#141414]">Delivery team details</h3>
                <p className="mt-1 text-xs text-neutral-500">
                  Rider contact, account, vehicle, availability, active deliveries, earnings, rating, and last coordinates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('delivery')}
                className="self-start rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50 sm:self-auto"
              >
                Open delivery operations
              </button>
            </div>
            {deliveryPartners.length ? (
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {deliveryPartners.map((partner) => {
                  const activeAssignments = activeAssignmentsFor(partner.id);
                  const fullName = partner.full_name || partner.username;
                  return (
                    <article key={partner.id} className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h4 className="font-extrabold text-[#141414]">{fullName}</h4>
                          <p className="mt-0.5 text-xs text-neutral-500">@{partner.username} · Rider #{partner.id}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${partner.is_available ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}>
                            {partner.is_available ? 'Online' : 'Offline'}
                          </span>
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${partner.is_approved ? 'bg-sky-100 text-sky-700' : 'bg-amber-100 text-amber-800'}`}>
                            {partner.is_approved ? 'Approved' : 'Approval pending'}
                          </span>
                          <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${partner.account_is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {partner.account_is_active ? 'Account active' : 'Account disabled'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 border-t border-neutral-100 pt-4 text-xs sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <p className="flex items-center gap-2 break-all text-neutral-700">
                            <Mail className="h-3.5 w-3.5 shrink-0 text-neutral-400" /> {partner.email || 'No email'}
                          </p>
                          <p className="flex items-center gap-2 text-neutral-700">
                            <Phone className="h-3.5 w-3.5 shrink-0 text-neutral-400" /> {partner.phone || 'No phone'}
                          </p>
                          <p className="text-neutral-600">Account verified: <span className="font-semibold">{partner.account_is_verified ? 'Yes' : 'No'}</span></p>
                          <p className="text-neutral-500">Joined: {partner.account_created_at ? new Date(partner.account_created_at).toLocaleDateString() : 'Unknown'}</p>
                        </div>
                        <div className="space-y-1.5">
                          <p className="font-semibold capitalize text-neutral-700">{partner.vehicle_type} · {partner.vehicle_number || 'Registration not provided'}</p>
                          <p className="text-neutral-600">License: <span className="font-semibold">{partner.license_number || 'Not provided'}</span></p>
                          <p className="text-neutral-600">Gender: <span className="font-semibold capitalize">{partner.gender || 'Not set'}</span></p>
                          <p className="font-mono text-neutral-500">
                            Location: {Number(partner.current_lat).toFixed(5)}, {Number(partner.current_lng).toFixed(5)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2 border-t border-neutral-100 pt-4 sm:grid-cols-4">
                        {[
                          { label: 'Active jobs', value: activeAssignments.length },
                          { label: 'Completed', value: partner.total_deliveries },
                          { label: 'Earnings', value: formatCurrency(partner.total_earnings) },
                          { label: 'Rating', value: `${partner.rating} / 5` },
                        ].map((metric) => (
                          <div key={metric.label} className="rounded-xl bg-neutral-50 px-3 py-2">
                            <p className="text-[10px] font-semibold text-neutral-500">{metric.label}</p>
                            <p className="mt-1 break-words text-xs font-extrabold text-neutral-800">{metric.value}</p>
                          </div>
                        ))}
                      </div>
                      {activeAssignments.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {activeAssignments.map((assignment) => (
                            <Link
                              key={assignment.id}
                              to={`/track/${assignment.order}`}
                              className="rounded-lg bg-[#FFF4EE] px-2.5 py-1.5 text-[10px] font-bold text-[#E84E16] hover:bg-orange-100"
                            >
                              {assignment.order_number} · {assignment.status.replaceAll('_', ' ')}
                            </Link>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-3xl border border-neutral-100 bg-white px-5 py-8 text-center text-sm text-neutral-500">
                {stats ? 'No delivery partners are registered yet.' : 'Loading delivery partner details…'}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-3xl border border-neutral-100 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-4 sm:px-6">
              <div>
                <h3 className="font-extrabold text-[#141414]">Recent orders</h3>
                <p className="mt-1 text-xs text-neutral-500">Latest activity across all restaurant partners</p>
              </div>
              <button type="button" onClick={() => setTab('orders')} className="text-xs font-bold text-[#E84E16] hover:underline">
                View all orders
              </button>
            </div>
            {recentOrders.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-neutral-50 text-[11px] uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Order</th>
                      <th className="px-5 py-3 font-semibold">Restaurant</th>
                      <th className="px-5 py-3 font-semibold">Placed</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {recentOrders.map((order) => (
                      <tr key={order.id} className="transition hover:bg-neutral-50/70">
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-[#E84E16]">{order.order_number}</td>
                        <td className="px-5 py-3.5 font-semibold text-neutral-700">{order.restaurant_name}</td>
                        <td className="px-5 py-3.5 text-xs text-neutral-500">{new Date(order.created_at).toLocaleString()}</td>
                        <td className="px-5 py-3.5">
                          <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-bold capitalize text-neutral-700">{order.status.replaceAll('_', ' ')}</span>
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-neutral-800">{formatCurrency(order.total_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="px-6 py-8 text-center text-sm text-neutral-500">{stats ? 'No recent orders to show.' : 'Loading recent orders…'}</p>
            )}
          </section>
        </div>
      )}

      {tab === 'database' && <DatabaseManager />}

      {tab === 'orders' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-neutral-100">
            <div>
              <h2 className="font-extrabold text-base text-[#141414]">All Orders &amp; Full Invoices ({orders.length})</h2>
              <p className="text-xs text-neutral-500">Automatically convert &amp; download PDF invoices with customer, phone, address, rider &amp; route details.</p>
            </div>
            <button
              onClick={() => {
                downloadAllOrdersPdf(orders);
                addToast('All invoices exported as PDF!');
              }}
              disabled={orders.length === 0}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] disabled:opacity-40 text-white text-xs font-bold transition cursor-pointer"
            >
              <Download className="w-4 h-4" /> Download All Invoices (PDF)
            </button>
          </div>

          <div className="bg-white rounded-3xl border border-neutral-100 overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
                <tr>
                  <th className="p-4">Order</th>
                  <th className="p-4">Customer &amp; Phone</th>
                  <th className="p-4">Address</th>
                  <th className="p-4">Rider &amp; Route</th>
                  <th className="p-4">Total</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Invoice PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-neutral-50/70">
                    <td className="p-4 font-mono font-bold text-xs">{o.order_number}</td>
                    <td className="p-4">
                      <p className="font-bold text-xs">{o.customer_name}</p>
                      <p className="text-[11px] text-neutral-500">{o.customer_phone || '—'}</p>
                    </td>
                    <td className="p-4 text-xs text-neutral-600 max-w-48 truncate">
                      {o.delivery_address_snapshot?.street_address}, {o.delivery_address_snapshot?.city}
                    </td>
                    <td className="p-4 text-xs">
                      <p className="font-semibold">{o.driver_name || 'Unassigned'} {o.driver_phone ? `(${o.driver_phone})` : ''}</p>
                      <p className="text-[11px] text-neutral-500">{o.route_progress ?? 0}% • {o.driver_vehicle || '—'}</p>
                    </td>
                    <td className="p-4 font-bold">{formatCurrency(o.total_amount)}</td>
                    <td className="p-4"><span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF4EE] text-[#FF5A1F] uppercase">{o.status}</span></td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => {
                          downloadOrderInvoicePdf(o);
                          addToast(`Downloaded ${o.order_number} PDF!`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#141414] hover:bg-[#FF5A1F] text-white text-xs font-bold transition cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'delivery' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { label: 'Delivery Partners', value: deliveryPartners.length, icon: Users },
              { label: 'Available Now', value: deliveryPartners.filter((partner) => partner.is_available && partner.is_approved).length, icon: Activity },
              { label: 'Active Deliveries', value: deliveryAssignments.filter((assignment) => ['accepted', 'picked_up', 'in_transit'].includes(assignment.status)).length, icon: Truck },
            ].map((stat) => (
              <div key={stat.label} className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
                  <span>{stat.label}</span>
                  <stat.icon className="h-4 w-4 text-[#FF5A1F]" />
                </div>
                <p className="mt-2 text-2xl font-extrabold">{stat.value}</p>
              </div>
            ))}
          </div>

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-extrabold">Delivery partners</h2>
              <p className="text-xs text-neutral-500">Contact, vehicle, approval, availability, and delivery performance.</p>
            </div>
            <div className="overflow-x-auto rounded-3xl border border-neutral-100 bg-white">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
                  <tr>
                    <th className="p-4">Partner</th>
                    <th className="p-4">Contact</th>
                    <th className="p-4">Vehicle / License</th>
                    <th className="p-4">Availability</th>
                    <th className="p-4">Performance</th>
                    <th className="p-4">Current Coordinates</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {deliveryPartners.map((partner) => (
                    <tr key={partner.id} className="align-top">
                      <td className="p-4">
                        <p className="font-bold">{partner.full_name || partner.username}</p>
                        <p className="mt-1 text-xs text-neutral-500">@{partner.username} · Partner #{partner.id} · {partner.gender || 'Gender not set'}</p>
                      </td>
                      <td className="p-4">
                        <p className="flex items-center gap-1.5 text-xs"><Mail className="h-3.5 w-3.5 text-neutral-400" />{partner.email || 'No email'}</p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-neutral-600"><Phone className="h-3.5 w-3.5 text-neutral-400" />{partner.phone || 'No phone'}</p>
                      </td>
                      <td className="p-4">
                        <p className="font-semibold capitalize">{partner.vehicle_type} · {partner.vehicle_number || 'No registration'}</p>
                        <p className="mt-1 text-xs text-neutral-500">License: {partner.license_number || 'Not provided'}</p>
                      </td>
                      <td className="p-4">
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${partner.is_available ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-600'}`}>
                          {partner.is_available ? 'Online' : 'Offline'}
                        </span>
                        <p className={`mt-2 text-xs font-semibold ${partner.is_approved ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {partner.is_approved ? 'Approved' : 'Approval pending'}
                        </p>
                      </td>
                      <td className="p-4 text-xs">
                        <p><span className="font-bold">{partner.total_deliveries}</span> completed</p>
                        <p className="mt-1"><span className="font-bold">{formatCurrency(partner.total_earnings)}</span> earned</p>
                        <p className="mt-1">Rating {partner.rating}</p>
                      </td>
                      <td className="p-4 font-mono text-xs text-neutral-600">
                        {Number(partner.current_lat).toFixed(5)}, {Number(partner.current_lng).toFixed(5)}
                      </td>
                    </tr>
                  ))}
                  {deliveryPartners.length === 0 && (
                    <tr><td colSpan="6" className="p-8 text-center text-sm text-neutral-500">No delivery partners found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-lg font-extrabold">All delivery orders</h2>
              <p className="text-xs text-neutral-500">Restaurant, pickup/delivery status, rider, route progress, and map access.</p>
            </div>
            <div className="overflow-x-auto rounded-3xl border border-neutral-100 bg-white">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
                  <tr>
                    <th className="p-4">Order / Restaurant</th>
                    <th className="p-4">Delivery address</th>
                    <th className="p-4">Rider</th>
                    <th className="p-4">Pickup / Order status</th>
                    <th className="p-4">Route tracking</th>
                    <th className="p-4">Map</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {deliveryAssignments.map((assignment) => {
                    const rider = deliveryPartners.find((partner) => partner.id === assignment.partner);
                    return (
                      <tr key={assignment.id} className="align-top">
                        <td className="p-4">
                          <p className="font-mono font-bold text-[#FF5A1F]">{assignment.order_number}</p>
                          <p className="mt-1 font-semibold">{assignment.restaurant_name}</p>
                        </td>
                        <td className="p-4 text-xs text-neutral-600">
                          {assignment.customer_address?.street_address || 'Address unavailable'}
                          <p className="mt-1 text-neutral-400">{assignment.customer_address?.city || ''}</p>
                        </td>
                        <td className="p-4 text-xs">
                          {rider ? (
                            <>
                              <p className="font-bold">{rider.username}</p>
                              <p className="mt-1 text-neutral-500">{rider.phone || rider.email || 'No contact details'}</p>
                              <p className="mt-1 capitalize text-neutral-500">{rider.vehicle_type} · {rider.vehicle_number || 'No registration'}</p>
                            </>
                          ) : <span className="text-amber-700">Awaiting rider assignment</span>}
                        </td>
                        <td className="p-4 text-xs">
                          <p className="font-bold capitalize">{assignment.status.replaceAll('_', ' ')}</p>
                          <p className="mt-1 text-neutral-500">Order: {assignment.order_status?.replaceAll('_', ' ') || 'Unknown'}</p>
                          {assignment.pickup_time && <p className="mt-1 text-neutral-400">Picked up {new Date(assignment.pickup_time).toLocaleString()}</p>}
                          {assignment.delivery_time && <p className="mt-1 text-neutral-400">Delivered {new Date(assignment.delivery_time).toLocaleString()}</p>}
                        </td>
                        <td className="p-4 text-xs">
                          <p className="font-bold">{assignment.route_progress}% · {assignment.tracking_mode === 'gps' ? 'Live GPS' : 'Simulated'}</p>
                          <p className="mt-1 font-mono text-neutral-500">{Number(assignment.current_lat).toFixed(5)}, {Number(assignment.current_lng).toFixed(5)}</p>
                          <p className="mt-1 text-neutral-400">Updated {new Date(assignment.updated_at).toLocaleString()}</p>
                        </td>
                        <td className="p-4">
                          <Link
                            to={`/track/${assignment.order}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141414] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#FF5A1F]"
                          >
                            <MapPin className="h-3.5 w-3.5" /> Open map
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                  {deliveryAssignments.length === 0 && (
                    <tr><td colSpan="6" className="p-8 text-center text-sm text-neutral-500">No delivery orders found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {tab === 'restaurants' && (
        <div className="space-y-5">
          <form onSubmit={createRestaurant} className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5">
              <h2 className="flex items-center gap-2 font-extrabold text-base">
                <Plus className="h-4 w-4 text-[#FF5A1F]" /> Add a restaurant
              </h2>
              <p className="mt-1 text-xs text-neutral-500">Choose an existing restaurant owner and enter the restaurant details.</p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="text-xs font-semibold text-neutral-600">
                Restaurant name
                <input
                  required
                  maxLength={150}
                  value={newRestaurant.name}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, name: event.target.value })}
                  placeholder="Restaurant name"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600">
                Type / category
                <select
                  required
                  value={newRestaurant.category}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, category: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                >
                  <option value="">Select type</option>
                  {restaurantCategories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-neutral-600">
                Restaurant owner
                <select
                  required
                  value={newRestaurant.owner}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, owner: event.target.value })}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                >
                  <option value="">Select owner</option>
                  {restaurantOwners.map((owner) => (
                    <option key={owner.id} value={owner.id}>{owner.username}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-neutral-600 sm:col-span-2 xl:col-span-3">
                Street address
                <input
                  required
                  maxLength={255}
                  value={newRestaurant.address}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, address: event.target.value })}
                  placeholder="Street address"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600">
                City
                <input
                  required
                  maxLength={100}
                  value={newRestaurant.city}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, city: event.target.value })}
                  placeholder="City"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600">
                State / province
                <input
                  required
                  maxLength={100}
                  value={newRestaurant.state}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, state: event.target.value })}
                  placeholder="State or province"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600">
                Phone
                <input
                  required
                  type="tel"
                  maxLength={25}
                  value={newRestaurant.phone}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, phone: event.target.value })}
                  placeholder="Restaurant phone"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600">
                Email (optional)
                <input
                  type="email"
                  value={newRestaurant.email}
                  onChange={(event) => setNewRestaurant({ ...newRestaurant, email: event.target.value })}
                  placeholder="restaurant@example.com"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-sm outline-none focus:border-[#FF5A1F]"
                />
              </label>
              <div className="flex items-end sm:col-span-2 xl:col-span-3">
                <button
                  type="submit"
                  disabled={creatingRestaurant || restaurantOwners.length === 0 || restaurantCategories.length === 0}
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#E04810] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  <Plus className="h-4 w-4" />
                  {creatingRestaurant ? 'Adding restaurant…' : 'Add restaurant'}
                </button>
                {restaurantOwners.length === 0 && (
                  <p className="ml-3 text-xs text-amber-700">Create an active restaurant-owner account first.</p>
                )}
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {restaurants.map((restaurant) => (
              <div key={restaurant.id} className="flex items-center justify-between gap-4 rounded-3xl border border-neutral-100 bg-white p-5">
                <div className="min-w-0">
                  <h3 className="font-bold">{restaurant.name}</h3>
                  <p className="text-xs text-neutral-500">
                    {[restaurant.city, restaurant.state].filter(Boolean).join(', ')} • Owner: {restaurant.owner_username}
                  </p>
                </div>
                <button
                  onClick={() => toggleApproveRestaurant(restaurant.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                    restaurant.is_approved ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {restaurant.is_approved ? 'Approved' : 'Pending'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="bg-white rounded-3xl border border-neutral-100 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="p-4">Username</th>
                <th className="p-4">Email</th>
                <th className="p-4">Role</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-4 font-bold">{u.username}</td>
                  <td className="p-4 text-neutral-500">{u.email}</td>
                  <td className="p-4 uppercase text-xs font-bold">{u.role}</td>
                  <td className="p-4">
                    <button
                      onClick={() => toggleUserActive(u.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                        u.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Suspended'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'payments' && (
        <div className="bg-white rounded-3xl border border-neutral-100 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-neutral-50 text-xs uppercase text-neutral-500">
              <tr>
                <th className="p-4">Transaction ID</th>
                <th className="p-4">Order</th>
                <th className="p-4">Method</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="p-4 font-mono text-xs font-bold">{p.transaction_id}</td>
                  <td className="p-4">{p.order_number}</td>
                  <td className="p-4 uppercase text-xs">{p.method}</td>
                  <td className="p-4 font-bold">{formatCurrency(p.amount)}</td>
                  <td className={`p-4 uppercase text-xs font-bold ${p.status === 'completed' ? 'text-emerald-600' : p.status === 'pending' ? 'text-amber-700' : 'text-neutral-500'}`}>{p.status.replaceAll('_', ' ')}</td>
                  <td className="p-4">
                    {p.method === 'upi_direct' && p.status === 'pending' && (
                      <button
                        type="button"
                        disabled={confirmingPaymentId === p.id}
                        onClick={() => confirmDirectUpiPayment(p)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
                      >
                        {confirmingPaymentId === p.id ? 'Confirming…' : 'Confirm received'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'coupons' && (
        <div className="space-y-6">
          <form onSubmit={createCoupon} className="p-6 rounded-3xl bg-white border border-neutral-100 grid grid-cols-1 sm:grid-cols-5 gap-3">
            <input required placeholder="CODE" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-sm uppercase" />
            <input required placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
            <input required type="number" placeholder="Value" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} className="px-3 py-2 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
            <button className="py-2 rounded-xl bg-[#FF5A1F] text-white text-sm font-bold cursor-pointer">Create Coupon</button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {coupons.map((c) => (
              <div key={c.id} className="p-5 rounded-3xl bg-white border border-neutral-100">
                <p className="font-mono font-extrabold text-lg text-[#FF5A1F]">{c.code}</p>
                <p className="text-xs text-neutral-600 mt-1">{c.description}</p>
                <p className="text-[11px] text-neutral-400 mt-2">Used {c.used_count} / {c.usage_limit}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
