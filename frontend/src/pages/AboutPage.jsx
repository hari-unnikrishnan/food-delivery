import { ChefHat, ShieldCheck, Truck } from 'lucide-react';
import { PageTransition } from '../components/MotionPrimitives';

export default function AboutPage() {
  return (
    <PageTransition className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div className="text-center max-w-2xl mx-auto space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-[#FF5A1F]">Our Story</p>
        <h1 className="text-4xl font-extrabold text-[#141414]">Built for Culinary Craft & Operational Speed</h1>
        <p className="text-neutral-600 leading-relaxed">
          ZestCraft connects diners with independent artisanal kitchens while giving restaurant owners, riders, and platform operators real-time ERP visibility.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-3xl bg-[#FFF9F5] border border-neutral-100 space-y-3">
          <ChefHat className="w-8 h-8 text-[#FF5A1F]" />
          <h3 className="font-extrabold text-lg">Kitchen-First ERP</h3>
          <p className="text-sm text-neutral-600">Live order queues, stock inventory controls, and dish-level analytics for every partner kitchen.</p>
        </div>
        <div className="p-6 rounded-3xl bg-[#FFF9F5] border border-neutral-100 space-y-3">
          <Truck className="w-8 h-8 text-[#FF5A1F]" />
          <h3 className="font-extrabold text-lg">Transparent Dispatch</h3>
          <p className="text-sm text-neutral-600">Real-time route progress, clear simulated vs. live GPS indicators, and instant rider earnings.</p>
        </div>
        <div className="p-6 rounded-3xl bg-[#FFF9F5] border border-neutral-100 space-y-3">
          <ShieldCheck className="w-8 h-8 text-[#FF5A1F]" />
          <h3 className="font-extrabold text-lg">Secure Architecture</h3>
          <p className="text-sm text-neutral-600">JWT role-based authentication and tokenized sandbox payments with zero stored card details.</p>
        </div>
      </div>
    </PageTransition>
  );
}
