import { useEffect, useState } from 'react';
import { Copy, Tag } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { PageTransition } from '../components/MotionPrimitives';
import { formatCurrency } from '../utils/currency';

export default function OffersPage() {
  const [coupons, setCoupons] = useState([]);
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/orders/coupons/').then((res) => setCoupons(res.data.results || res.data)).catch(() => {});
  }, []);

  const copyCode = (code) => {
    navigator.clipboard?.writeText(code);
    addToast(`Copied ${code} to clipboard!`);
  };

  return (
    <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-[#141414]">Offers & Promo Codes</h1>
        <p className="text-sm text-neutral-500 mt-1">Sample promo codes for browsing; applying offers requires the backend.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {coupons.map((c) => (
          <div key={c.id} className="p-6 rounded-3xl bg-[#FFF9F5] border border-[#FF5A1F]/20 flex flex-col justify-between space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF5A1F] text-white text-xs font-bold">
                <Tag className="w-3.5 h-3.5" />
                {c.discount_type === 'percent' ? `${c.discount_value}% OFF` : `${formatCurrency(c.discount_value)} OFF`}
              </span>
              <h2 className="text-2xl font-mono font-extrabold text-[#141414] mt-4">{c.code}</h2>
              <p className="text-sm text-neutral-600 mt-2">{c.description}</p>
              <p className="text-xs text-neutral-400 mt-2">Min order: {formatCurrency(c.min_order_amount)}</p>
            </div>
            <button
              onClick={() => copyCode(c.code)}
              className="w-full py-2.5 rounded-xl bg-[#141414] hover:bg-[#FF5A1F] text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Code
            </button>
          </div>
        ))}
      </div>
    </PageTransition>
  );
}
