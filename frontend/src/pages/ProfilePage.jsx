import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Heart, MapPin, Package, Trash2, User } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageTransition } from '../components/MotionPrimitives';

export default function ProfilePage() {
  const { user, refreshMe } = useAuth();
  const { addToast } = useToast();
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '', preferred_cuisine: '' });
  const [addresses, setAddresses] = useState([]);

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone: user.phone || '',
        preferred_cuisine: user.customer_profile?.preferred_cuisine || '',
      });
      api.get('/auth/addresses/').then((res) => setAddresses(res.data.results || res.data)).catch(() => {});
    }
  }, [user]);

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.patch('/auth/me/', form);
      await refreshMe();
      addToast('Profile updated!');
    } catch {
      addToast('Failed to update profile.', 'error');
    }
  };

  const deleteAddress = async (id) => {
    await api.delete(`/auth/addresses/${id}/`);
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    addToast('Address removed.', 'info');
  };

  if (!user) return <div className="max-w-3xl mx-auto px-4 py-20 text-center">Please sign in to view your profile.</div>;

  return (
    <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="bg-[#141414] text-white rounded-[2rem] p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#FF5A1F] flex items-center justify-center text-2xl font-extrabold">
            {(user.first_name?.[0] || user.username[0]).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-extrabold">{user.first_name} {user.last_name}</h1>
            <p className="text-sm text-neutral-400">@{user.username} • {user.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 bg-white/10 px-4 py-2.5 rounded-2xl">
          <Award className="w-5 h-5 text-[#FF5A1F]" />
          <div>
            <p className="text-xs text-neutral-300">Loyalty Points</p>
            <p className="font-extrabold text-sm">{user.customer_profile?.loyalty_points || 0} pts</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link to="/orders" className="p-5 rounded-3xl bg-[#FFF9F5] border border-neutral-100 flex items-center gap-3 hover:border-[#FF5A1F]/40 transition">
          <Package className="w-6 h-6 text-[#FF5A1F]" />
          <div><p className="font-bold">Order History</p><p className="text-xs text-neutral-500">View past & active deliveries</p></div>
        </Link>
        <Link to="/wishlist" className="p-5 rounded-3xl bg-[#FFF9F5] border border-neutral-100 flex items-center gap-3 hover:border-[#FF5A1F]/40 transition">
          <Heart className="w-6 h-6 text-[#FF5A1F]" />
          <div><p className="font-bold">Saved Wishlist</p><p className="text-xs text-neutral-500">Quick-order your favorite dishes</p></div>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <form onSubmit={saveProfile} className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm space-y-4">
          <h2 className="font-extrabold text-lg flex items-center gap-2"><User className="w-5 h-5 text-[#FF5A1F]" /> Account Details</h2>
          <input placeholder="First Name" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
          <input placeholder="Last Name" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
          <input placeholder="Preferred Cuisine" value={form.preferred_cuisine} onChange={(e) => setForm({ ...form, preferred_cuisine: e.target.value })} className="w-full px-4 py-2.5 rounded-xl bg-neutral-50 border border-neutral-200 text-sm" />
          <button className="px-6 py-2.5 rounded-xl bg-[#141414] hover:bg-[#FF5A1F] text-white text-sm font-bold transition cursor-pointer">Save Changes</button>
        </form>

        <div className="p-6 rounded-3xl bg-white border border-neutral-100 shadow-sm space-y-4">
          <h2 className="font-extrabold text-lg flex items-center gap-2"><MapPin className="w-5 h-5 text-[#FF5A1F]" /> Saved Addresses</h2>
          {addresses.length === 0 ? (
            <p className="text-sm text-neutral-500">No addresses saved yet. Add one during checkout.</p>
          ) : (
            addresses.map((a) => (
              <div key={a.id} className="p-4 rounded-2xl bg-neutral-50 flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">{a.label} {a.is_default && <span className="text-[10px] text-[#FF5A1F] ml-1">(Default)</span>}</p>
                  <p className="text-xs text-neutral-500">{a.street_address}, {a.city} {a.postal_code}</p>
                </div>
                <button onClick={() => deleteAddress(a.id)} className="text-neutral-400 hover:text-red-500 cursor-pointer">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </PageTransition>
  );
}
