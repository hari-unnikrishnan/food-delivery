import { useState } from 'react';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { PageTransition } from '../components/MotionPrimitives';

export default function ContactPage() {
  const { addToast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', message: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    addToast('Message received! Our support team will respond shortly.');
    setForm({ name: '', email: '', message: '' });
  };

  return (
    <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <h1 className="text-3xl font-extrabold text-[#141414]">Contact ZestCraft</h1>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Questions about an order, restaurant onboarding, or delivery partnerships? Reach out anytime.
          </p>
          <div className="space-y-4 text-sm">
            <p className="flex items-center gap-3"><Phone className="w-4 h-4 text-[#FF5A1F]" /> +1 (800) 555-ZEST</p>
            <p className="flex items-center gap-3"><Mail className="w-4 h-4 text-[#FF5A1F]" /> support@zestcraft.io</p>
            <p className="flex items-center gap-3"><MapPin className="w-4 h-4 text-[#FF5A1F]" /> 100 Culinary Tech Way, Bengaluru</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 p-8 rounded-3xl bg-[#FFF9F5] border border-neutral-100 space-y-4">
          <input required placeholder="Your Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-white border border-neutral-200 text-sm outline-none" />
          <input required type="email" placeholder="Your Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-white border border-neutral-200 text-sm outline-none" />
          <textarea required rows={4} placeholder="How can we help?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-white border border-neutral-200 text-sm outline-none" />
          <button className="px-6 py-3.5 rounded-2xl bg-[#FF5A1F] hover:bg-[#E04810] text-white font-bold text-sm flex items-center gap-2 transition cursor-pointer">
            <Send className="w-4 h-4" /> Send Message
          </button>
        </form>
      </div>
    </PageTransition>
  );
}
