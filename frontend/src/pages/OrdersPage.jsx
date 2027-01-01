import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Package } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageTransition } from '../components/MotionPrimitives';
import { formatCurrency } from '../utils/currency';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const loadOrders = () => {
    api.get('/orders/?scope=mine')
      .then((res) => setOrders(res.data.results || res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const cancelOrder = async (id) => {
    try {
      const { data } = await api.post(`/orders/${id}/cancel/`);
      addToast(
        data.payment_method === 'upi_sandbox'
          ? 'Demo order cancelled. No payment was charged.'
          : data.payment_status === 'refund_pending'
          ? 'Order cancelled. Razorpay refund is being processed.'
          : data.payment_status === 'refunded'
          ? 'Order cancelled and payment refunded.'
          : 'Order cancelled.',
        'info',
      );
      loadOrders();
    } catch (err) {
      addToast(err.response?.data?.detail || 'Cannot cancel order.', 'error');
    }
  };

  return (
    <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-extrabold text-[#141414] mb-8">Order History</h1>

      {loading ? (
        <p className="text-neutral-500">Loading orders...</p>
      ) : orders.length === 0 ? (
        <div className="text-center py-20 bg-neutral-50 rounded-3xl">
          <Package className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="font-bold">No orders placed yet</p>
          <Link to="/restaurants" className="inline-block mt-4 px-5 py-2.5 rounded-full bg-[#FF5A1F] text-white text-sm font-bold">
            Order Now
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <div key={o.id} className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono font-extrabold text-sm text-[#141414]">{o.order_number}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FFF4EE] text-[#FF5A1F] uppercase">
                    {o.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="font-bold text-base">{o.restaurant_name}</p>
                <p className="text-xs text-neutral-500">
                  {o.items?.map((i) => `${i.quantity}× ${i.food_name}`).join(', ')}
                </p>
                {o.payment_method === 'upi_direct' && o.payment_status === 'pending' && (
                  <p className="text-xs font-semibold text-amber-700">UPI payment awaiting admin verification</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-extrabold text-lg mr-2">{formatCurrency(o.total_amount)}</span>
                {['pending', 'confirmed'].includes(o.status)
                  && !(o.payment_method === 'upi_direct' && o.payment_status === 'pending') && (
                  <button
                    onClick={() => cancelOrder(o.id)}
                    className="px-4 py-2 rounded-full border border-red-200 text-red-600 text-xs font-bold hover:bg-red-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <Link
                  to={`/track/${o.id}`}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#141414] hover:bg-[#FF5A1F] text-white text-xs font-bold transition"
                >
                  <MapPin className="w-3.5 h-3.5" /> Track Order
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </PageTransition>
  );
}
