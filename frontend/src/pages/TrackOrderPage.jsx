import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, MapPin, Navigation, Radio, Star, Truck } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import LiveRouteMap from '../components/LiveRouteMap';
import { PageTransition } from '../components/MotionPrimitives';
import { formatCurrency } from '../utils/currency';
import { createUpiIntent } from '../utils/upi';
import { QRCodeSVG } from 'qrcode.react';

const STEPS = [
  { key: 'pending', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'preparing', label: 'Preparing' },
  { key: 'ready', label: 'Ready for Pickup' },
  { key: 'on_the_way', label: 'On the Way' },
  { key: 'delivered', label: 'Delivered' },
];

export default function TrackOrderPage() {
  const { id } = useParams();
  const { addToast } = useToast();
  const [order, setOrder] = useState(null);
  const [tracking, setTracking] = useState(null);
  const [autoTravel, setAutoTravel] = useState(true);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);

  const loadTracking = async () => {
    try {
      const oRes = await api.get(`/orders/${id}/`);
      setOrder(oRes.data);
      if (oRes.data.payment_method === 'upi_direct' && oRes.data.payment_status === 'pending') {
        setTracking(null);
        return;
      }
      const tRes = await api.get(`/delivery/track/${id}/`);
      setTracking(tRes.data);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTracking();
    const interval = setInterval(loadTracking, 6000);
    return () => clearInterval(interval);
  }, [id]);

  // Automatic traveling along the route in simulated mode
  useEffect(() => {
    if (!autoTravel || !tracking || !order) return;
    if (order.status !== 'on_the_way') return;
    if (!['picked_up', 'in_transit'].includes(tracking.status)) return;
    if (tracking.tracking_mode !== 'simulated' || tracking.route_progress >= 98) return;

    const timer = setInterval(async () => {
      try {
        const { data } = await api.post(`/delivery/assignments/${tracking.id}/update_location/`, {
          tracking_mode: 'simulated',
        });
        setTracking(data);
      } catch {
        // ignore transient errors
      }
    }, 3500);
    return () => clearInterval(timer);
  }, [autoTravel, tracking?.id, tracking?.status, tracking?.tracking_mode, tracking?.route_progress, order?.status]);

  const simulateRouteStep = async () => {
    if (!tracking || simulating) return;
    setSimulating(true);
    try {
      const { data } = await api.post(`/delivery/assignments/${tracking.id}/update_location/`, {
        tracking_mode: 'simulated',
      });
      setTracking(data);
      addToast(`Simulated rider moved along the route to ${data.route_progress}%.`, 'info');
    } catch (error) {
      addToast(error.response?.data?.detail || 'Could not update location.', 'error');
    } finally {
      setSimulating(false);
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-20 text-center text-neutral-500">Loading live tracking...</div>;
  if (!order) return <div className="max-w-4xl mx-auto px-4 py-20 text-center text-neutral-500">Order not found.</div>;

  const currentIndex = Math.max(0, STEPS.findIndex((s) => s.key === order.status));

  return (
    <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#FF5A1F]">
            {order.payment_method === 'upi_direct' && order.payment_status === 'pending'
              ? 'Awaiting payment verification'
              : 'Live Order Tracking'}
          </p>
          <h1 className="text-3xl font-extrabold text-[#141414] mt-1">{order.order_number}</h1>
          <p className="text-sm text-neutral-500">{order.restaurant_name} • Est. {order.estimated_delivery_mins} mins</p>
        </div>

        <div className="flex items-center gap-2">
          {tracking && (
            <span className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              tracking.tracking_mode === 'gps' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
            }`}>
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              {tracking.tracking_mode === 'gps' ? 'Live Device GPS' : 'Simulated Route Tracking'}
            </span>
          )}
          {order.status === 'on_the_way' && tracking?.tracking_mode === 'simulated' && tracking.route_progress < 100 && (
            <button
              onClick={simulateRouteStep}
              disabled={simulating}
              className="px-3.5 py-1.5 rounded-full bg-[#141414] hover:bg-[#FF5A1F] text-white text-xs font-bold transition cursor-pointer"
            >
              {simulating ? 'Moving rider...' : 'Simulate GPS Ping'}
            </button>
          )}
        </div>
        {tracking?.tracking_mode === 'simulated' && (
          <p className="text-xs text-neutral-500">
            Demo route updates follow a straight line to the delivery address. SMS alerts are logged in the Django terminal only; no text messages are sent.
          </p>
        )}
      </div>

      {order.payment_method === 'upi_direct' && order.payment_status === 'pending' && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="rounded-2xl border border-neutral-200 bg-white p-3">
              <QRCodeSVG
                value={createUpiIntent({
                  upiId: order.payment_upi_id,
                  payeeName: order.payment_upi_payee_name,
                  amount: order.total_amount,
                  orderNumber: order.order_number,
                })}
                size={208}
                level="M"
                includeMargin
                title="UPI payment QR with exact order amount"
              />
            </div>
            <div className="space-y-2 text-center sm:text-left">
              <h2 className="font-extrabold text-[#141414]">Payment awaiting admin verification</h2>
              <p className="text-sm text-neutral-700">Pay <span className="font-bold">{formatCurrency(order.total_amount)}</span> to <span className="font-bold">{order.payment_upi_id}</span>.</p>
              <p className="text-xs text-neutral-600">The QR pre-fills the payee, exact amount, and order reference. Order preparation and delivery tracking start after an admin verifies receipt.</p>
              <a
                href={createUpiIntent({
                  upiId: order.payment_upi_id,
                  payeeName: order.payment_upi_payee_name,
                  amount: order.total_amount,
                  orderNumber: order.order_number,
                })}
                className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white"
              >
                Open GPay / UPI app
              </a>
            </div>
          </div>
        </div>
      )}

      {/* PROGRESS TIMELINE */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white border border-neutral-100 shadow-sm">
        {order.status === 'cancelled' ? (
          <div className="text-center py-6 text-red-600 font-bold">This order has been cancelled.</div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-4">
            {STEPS.map((step, idx) => {
              const done = idx <= currentIndex;
              return (
                <motion.div
                  key={step.key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className={`p-3 rounded-2xl border text-center transition ${
                    done ? 'bg-[#FFF4EE] border-[#FF5A1F]/40 text-[#141414]' : 'bg-neutral-50 border-neutral-100 text-neutral-400'
                  }`}
                >
                  <CheckCircle2 className={`w-6 h-6 mx-auto mb-2 ${done ? 'text-[#FF5A1F]' : 'text-neutral-300'}`} />
                  <p className="text-xs font-bold">{step.label}</p>
                </motion.div>
              );
            })}
          </div>
        )}

        {tracking && (
          <div className="mt-8 pt-6 border-t border-neutral-100">
            <div className="flex items-center justify-between text-xs font-bold text-neutral-600 mb-2">
              <span className="flex items-center gap-1.5"><Navigation className="w-4 h-4 text-[#FF5A1F]" /> Route Progress ({tracking.route_progress}%)</span>
              <span className="font-mono text-neutral-500">Lat {tracking.current_lat}, Lng {tracking.current_lng}</span>
            </div>
            <div className="h-3 rounded-full bg-neutral-100 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${tracking.route_progress}%` }}
                transition={{ duration: 0.6 }}
                className="h-full bg-gradient-to-r from-[#FF5A1F] to-amber-500 rounded-full"
              />
            </div>
          </div>
        )}
      </div>

      {/* LIVE ROUTE MAP */}
      {tracking && (
        <LiveRouteMap
          restaurantName={order.restaurant_name}
          restaurantLat={tracking.restaurant_lat}
          restaurantLng={tracking.restaurant_lng}
          customerCity={order.delivery_address_snapshot?.city}
          customerLat={order.delivery_address_snapshot?.latitude}
          customerLng={order.delivery_address_snapshot?.longitude}
          progress={tracking.route_progress}
          driverName={order.driver_name}
          driverGender={tracking.partner_gender || order.driver_gender}
          driverVehicle={tracking.partner_vehicle || order.driver_vehicle}
          lat={tracking.current_lat}
          lng={tracking.current_lng}
          trackingMode={tracking.tracking_mode}
          autoTravel={autoTravel}
          onToggleAutoTravel={() => setAutoTravel((a) => !a)}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-[#FFF9F5] border border-neutral-100 space-y-3">
          <h2 className="font-extrabold text-base flex items-center gap-2"><Truck className="w-5 h-5 text-[#FF5A1F]" /> Delivery Partner</h2>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#141414] text-white flex items-center justify-center font-extrabold text-sm">
              {(order.driver_name?.[0] || 'D').toUpperCase()}
            </div>
            <div>
              <p className="text-sm font-bold flex items-center gap-2">
                <span>{order.driver_name || 'Awaiting rider assignment'}</span>
                {(tracking?.partner_gender || order.driver_gender) && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-neutral-200 text-[10px] font-bold uppercase text-neutral-600">
                    {tracking?.partner_gender || order.driver_gender}
                  </span>
                )}
              </p>
              {order.driver_name && (
                <p className="text-xs text-neutral-500 flex items-center gap-2 mt-0.5 capitalize">
                  <span>{tracking?.partner_vehicle || order.driver_vehicle || 'Scooter'}</span>
                  <span>•</span>
                  <span className="flex items-center gap-0.5 text-amber-500 font-bold">
                    <Star className="w-3 h-3 fill-amber-400" /> {tracking?.partner_rating || order.driver_rating || '4.9'}
                  </span>
                </p>
              )}
            </div>
          </div>
          <p className="text-xs text-neutral-500 flex items-center gap-1.5 pt-1">
            <MapPin className="w-4 h-4 text-[#FF5A1F]" />
            Delivering to: {order.delivery_address_snapshot?.street_address}, {order.delivery_address_snapshot?.city}
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm space-y-3">
          <h2 className="font-extrabold text-base">Order Receipt</h2>
          <div className="space-y-1.5 text-sm">
            {order.items?.map((i) => (
              <div key={i.id} className="flex justify-between text-neutral-600">
                <span>{i.quantity}× {i.food_name}</span>
                <span>{formatCurrency(i.total_price)}</span>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-neutral-100 flex justify-between font-extrabold text-base">
            <span>
              {order.payment_method === 'upi_sandbox'
                ? 'Demo payment (not charged)'
                : order.payment_status === 'completed'
                  ? 'Total Paid'
                  : 'Total'} ({order.payment_method})
            </span>
            <span>{formatCurrency(order.total_amount)}</span>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
