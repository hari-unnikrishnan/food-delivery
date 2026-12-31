import { useEffect, useState } from 'react';
import { CheckCircle2, DollarSign, History, MapPin, Navigation, Power, Truck } from 'lucide-react';
import api from '../services/api';
import DashboardLayout from '../components/DashboardLayout';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/currency';

const TABS = [
  { id: 'available', label: 'Available Orders', icon: Truck },
  { id: 'active', label: 'My Deliveries', icon: Navigation },
  { id: 'history', label: 'History & Earnings', icon: History },
];

export default function DeliveryDashboard() {
  const { addToast } = useToast();
  const [tab, setTab] = useState('available');
  const [partner, setPartner] = useState(null);
  const [available, setAvailable] = useState([]);
  const [mine, setMine] = useState([]);

  const loadAll = async () => {
    try {
      const [pRes, avRes, mRes] = await Promise.all([
        api.get('/delivery/partners/me/'),
        api.get('/delivery/assignments/?scope=available'),
        api.get('/delivery/assignments/'),
      ]);
      setPartner(pRes.data);
      setAvailable(avRes.data.results || avRes.data);
      setMine(mRes.data.results || mRes.data);
    } catch {
      addToast('Failed to load rider data.', 'error');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const toggleOnline = async () => {
    const { data } = await api.post('/delivery/partners/toggle_availability/');
    setPartner(data);
    addToast(data.is_available ? 'You are now Online!' : 'You are now Offline.', 'info');
  };

  const acceptOrder = async (id) => {
    try {
      await api.post(`/delivery/assignments/${id}/accept/`);
      addToast('Delivery accepted!');
      setTab('active');
      loadAll();
    } catch (err) {
      addToast(err.response?.data?.detail || 'Could not accept.', 'error');
    }
  };

  const confirmPickup = async (id) => {
    await api.post(`/delivery/assignments/${id}/confirm_pickup/`);
    addToast('Pickup confirmed! En route to customer.');
    loadAll();
  };

  const confirmDelivery = async (id) => {
    await api.post(`/delivery/assignments/${id}/confirm_delivery/`);
    addToast('Delivery completed! Earnings credited.');
    loadAll();
  };

  const activeList = mine.filter((a) => !['delivered', 'cancelled'].includes(a.status));
  const historyList = mine.filter((a) => a.status === 'delivered');

  return (
    <DashboardLayout
      title="Rider App"
      subtitle="Accept nearby deliveries, update live status, and track earnings."
      tabs={TABS}
      activeTab={tab}
      onTabChange={setTab}
    >
      {partner && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="p-5 rounded-3xl bg-white border border-neutral-100 flex items-center justify-between">
            <div>
              <p className="text-xs text-neutral-500 font-semibold">Duty Status</p>
              <p className="text-lg font-extrabold mt-1">{partner.is_available ? 'Online & Ready' : 'Offline'}</p>
            </div>
            <button
              onClick={toggleOnline}
              className={`p-3 rounded-2xl text-white cursor-pointer ${partner.is_available ? 'bg-emerald-600' : 'bg-neutral-400'}`}
            >
              <Power className="w-5 h-5" />
            </button>
          </div>
          <div className="p-5 rounded-3xl bg-white border border-neutral-100">
            <p className="text-xs text-neutral-500 font-semibold">Total Earnings</p>
            <p className="text-2xl font-extrabold mt-1 flex items-center gap-1"><DollarSign className="w-5 h-5 text-[#FF5A1F]" />{partner.total_earnings}</p>
          </div>
          <div className="p-5 rounded-3xl bg-white border border-neutral-100">
            <p className="text-xs text-neutral-500 font-semibold">Completed Deliveries</p>
            <p className="text-2xl font-extrabold mt-1">{partner.total_deliveries}</p>
          </div>
        </div>
      )}

      {tab === 'available' && (
        <div className="space-y-4">
          {available.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl text-neutral-500">No open delivery requests right now.</div>
          ) : (
            available.map((a) => (
              <div key={a.id} className="p-5 rounded-3xl bg-white border border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="font-mono font-bold text-xs text-[#FF5A1F]">{a.order_number}</span>
                  <h3 className="font-extrabold text-base mt-0.5">{a.restaurant_name}</h3>
                  <p className="text-xs text-neutral-500 flex items-center gap-1 mt-1">
                    <MapPin className="w-3.5 h-3.5 text-[#FF5A1F]" /> Drop: {a.customer_address?.street_address}, {a.customer_address?.city}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-sm text-emerald-600">+{formatCurrency(a.delivery_fee_earned)}</span>
                  <button
                    onClick={() => acceptOrder(a.id)}
                    className="px-5 py-2.5 rounded-xl bg-[#FF5A1F] text-white text-xs font-bold cursor-pointer"
                  >
                    Accept Delivery
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'active' && (
        <div className="space-y-4">
          {activeList.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl text-neutral-500">No active deliveries.</div>
          ) : (
            activeList.map((a) => (
              <div key={a.id} className="p-5 rounded-3xl bg-white border border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="font-mono font-bold text-xs text-[#FF5A1F]">{a.order_number} • {a.status.toUpperCase()}</span>
                  <h3 className="font-extrabold text-base mt-0.5">{a.restaurant_name}</h3>
                  <p className="text-xs text-neutral-500">{a.customer_address?.street_address}, {a.customer_address?.city}</p>
                </div>
                <div className="flex gap-2">
                  {a.status === 'accepted' && (
                    <button onClick={() => confirmPickup(a.id)} className="px-4 py-2 rounded-xl bg-[#141414] text-white text-xs font-bold cursor-pointer">
                      Confirm Pickup
                    </button>
                  )}
                  {a.status === 'picked_up' && (
                    <button onClick={() => confirmDelivery(a.id)} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                      <CheckCircle2 className="w-4 h-4" /> Confirm Delivered
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          {historyList.map((a) => (
            <div key={a.id} className="p-4 rounded-2xl bg-white border border-neutral-100 flex items-center justify-between text-sm">
              <div>
                <p className="font-bold">{a.order_number} — {a.restaurant_name}</p>
                <p className="text-xs text-neutral-500">{a.customer_address?.city}</p>
              </div>
              <span className="font-extrabold text-emerald-600">+{formatCurrency(a.delivery_fee_earned)}</span>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
