import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bike, ChefHat, Coffee, CreditCard, Download, Flame, Pizza, Sparkles, Utensils } from 'lucide-react';

const INTRO_DURATION_SEC = 60;

const SCENES = [
  {
    title: 'ZestCraft Platform',
    subtitle: 'All-in-one Food Delivery & Restaurant Management ERP — built for customers, kitchens, riders, and admins.',
    badge: 'Scene 1 • Purpose & Vision',
    icon: Sparkles,
  },
  {
    title: 'Customer Ordering',
    subtitle: 'Browse curated kitchens, filter Veg/Non-Veg dishes, apply promo coupons, and add items to your synced cart.',
    badge: 'Scene 2 • Storefront & Cart',
    icon: ChefHat,
  },
  {
    title: 'Indian Checkout & Payments',
    subtitle: 'Pay seamlessly with Google Pay (UPI), Scan & Pay UPI QR, RuPay/Visa/Mastercard, or Cash on Delivery.',
    badge: 'Scene 3 • Fast Checkout',
    icon: CreditCard,
  },
  {
    title: 'Live Bike Route Tracking',
    subtitle: 'Watch your delivery partner travel on a real interactive map with live kilometer distance and ETA updates.',
    badge: 'Scene 4 • Real-Time Map',
    icon: Bike,
  },
  {
    title: 'Kitchen, Rider & Admin ERP',
    subtitle: 'Manage incoming orders, menu inventory, rider earnings, and live database analytics from dedicated portals.',
    badge: 'Scene 5 • Complete ERP',
    icon: Utensils,
  },
];

const CULINARY_FLOATERS = [
  { left: '10%', top: '20%', Icon: Pizza, delay: 0, dur: 6 },
  { left: '84%', top: '22%', Icon: ChefHat, delay: 0.7, dur: 6.5 },
  { left: '14%', top: '72%', Icon: Coffee, delay: 1.2, dur: 5.5 },
  { left: '82%', top: '74%', Icon: Utensils, delay: 0.4, dur: 6.2 },
  { left: '24%', top: '42%', Icon: Flame, delay: 0.9, dur: 5 },
  { left: '75%', top: '46%', Icon: Flame, delay: 1.5, dur: 5.4 },
];

function TypewriterText({ text }) {
  const [shownCount, setShownCount] = useState(0);

  useEffect(() => {
    setShownCount(0);
    const id = setInterval(() => {
      setShownCount((c) => {
        if (c >= text.length) {
          clearInterval(id);
          return c;
        }
        return c + 1;
      });
    }, 32);
    return () => clearInterval(id);
  }, [text]);

  return (
    <p className="text-xs sm:text-sm text-white font-medium leading-relaxed min-h-[2.75rem]">
      {text.slice(0, shownCount)}
      <span className="inline-block w-0.5 h-4 bg-[#FF5A1F] ml-0.5 align-middle animate-pulse" />
    </p>
  );
}

export function SplashLogo3D() {
  const [visible, setVisible] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!visible) return;
    const tick = setInterval(() => {
      setElapsed((prev) => {
        if (prev + 1 >= INTRO_DURATION_SEC) {
          setVisible(false);
          return INTRO_DURATION_SEC;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [visible]);

  const sceneIndex = Math.min(SCENES.length - 1, Math.floor(elapsed / 12));
  const scene = SCENES[sceneIndex];
  const SceneIcon = scene.icon;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[9999] bg-[#0B0B0F] flex flex-col items-center justify-center overflow-hidden select-none px-4"
          style={{ perspective: '1200px' }}
        >
          {/* Restaurant-Themed Cinematic Photo Backdrop + Dark Vignette */}
          <motion.div
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-0 bg-cover bg-center opacity-20 pointer-events-none"
            style={{
              backgroundImage: 'url("https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1400&q=80")',
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/85 via-[#0B0B0F]/75 to-black/95 pointer-events-none" />

          {/* Floating Restaurant & Culinary Icons in Warm Ember Glow */}
          {CULINARY_FLOATERS.map((f, idx) => {
            const FloatIcon = f.Icon;
            return (
              <motion.div
                key={idx}
                animate={{ y: [0, -24, 0], rotate: [-8, 8, -8], opacity: [0.18, 0.45, 0.18] }}
                transition={{ duration: f.dur, delay: f.delay, repeat: Infinity, ease: 'easeInOut' }}
                style={{ left: f.left, top: f.top }}
                className="absolute text-[#FF5A1F] pointer-events-none"
              >
                <FloatIcon className="w-7 h-7 sm:w-9 sm:h-9" />
              </motion.div>
            );
          })}

          {/* Warm Wood-Fired Ember Rings */}
          <motion.div
            animate={{ rotate: [0, 360], scale: [0.95, 1.1, 0.95] }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            className="absolute w-80 h-80 sm:w-[28rem] sm:h-[28rem] rounded-full border border-dashed border-[#FF5A1F]/40 pointer-events-none"
          />
          <motion.div
            animate={{ scale: [1, 1.28, 1], opacity: [0.16, 0.34, 0.16] }}
            transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[#FF5A1F]/25 blur-3xl pointer-events-none"
          />

          {/* 3-Part Joining Orange 3D Z Emblem on Black Badge */}
          <motion.div
            initial={{ rotateY: -35, rotateX: 25, scale: 0.85 }}
            animate={{ rotateY: [0, 12, -12, 0], rotateX: [0, -8, 8, 0], scale: 1 }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-[2rem] bg-gradient-to-br from-[#1A1A20] via-[#0D0D10] to-black border-2 border-[#FF5A1F]/50 shadow-2xl shadow-[#FF5A1F]/40 flex items-center justify-center overflow-hidden"
          >
            {/* Light sweep */}
            <motion.div
              animate={{ x: ['-140%', '200%'] }}
              transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut' }}
              className="absolute inset-y-0 w-14 bg-gradient-to-r from-transparent via-[#FF5A1F]/30 to-transparent skew-x-[-20deg] pointer-events-none"
            />

            <svg viewBox="0 0 512 512" className="w-24 h-24 sm:w-28 sm:h-28 overflow-visible drop-shadow-xl">
              <defs>
                <linearGradient id="z3dTop" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FF8C5A" />
                  <stop offset="100%" stopColor="#FF5A1F" />
                </linearGradient>
                <linearGradient id="z3dDiag" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FF5A1F" />
                  <stop offset="100%" stopColor="#D93B06" />
                </linearGradient>
                <linearGradient id="z3dBot" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#E64A12" />
                  <stop offset="100%" stopColor="#FF7A45" />
                </linearGradient>
              </defs>

              <motion.path
                d="M128 136 H384 L356 196 H128 Z"
                fill="url(#z3dTop)"
                stroke="#FFB394"
                strokeWidth="4"
                strokeLinejoin="round"
                initial={{ x: -160, y: -120, rotate: -25, opacity: 0 }}
                animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 120, damping: 14, duration: 0.8 }}
              />
              <motion.path
                d="M384 136 L196 316 H128 L316 196 Z"
                fill="url(#z3dDiag)"
                stroke="#FFB394"
                strokeWidth="4"
                strokeLinejoin="round"
                initial={{ scale: 2.1, rotate: 35, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 115, damping: 14, delay: 0.22, duration: 0.8 }}
              />
              <motion.path
                d="M156 316 H384 V376 H128 Z"
                fill="url(#z3dBot)"
                stroke="#FFB394"
                strokeWidth="4"
                strokeLinejoin="round"
                initial={{ x: 160, y: 120, rotate: 25, opacity: 0 }}
                animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.4, duration: 0.8 }}
              />
            </svg>
          </motion.div>

          {/* Animated 60-Second Scene Showcase */}
          <AnimatePresence mode="wait">
            <motion.div
              key={sceneIndex}
              initial={{ opacity: 0, y: 16, rotateX: 15 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.5 }}
              className="mt-7 text-center max-w-md space-y-2"
            >
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF5A1F]/15 border border-[#FF5A1F]/30 text-[#FF7A45] text-[11px] font-bold uppercase tracking-wider">
                <SceneIcon className="w-3.5 h-3.5" />
                {scene.badge}
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                {scene.title}
              </h2>
              <TypewriterText text={scene.subtitle} />
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setVisible(false)}
              className="px-5 py-2 rounded-full bg-white/10 hover:bg-[#FF5A1F] text-xs font-bold text-white transition cursor-pointer"
            >
              Skip Intro &amp; Enter App
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function MobileInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!deferredPrompt) return null;

  const handleInstall = async () => {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  return (
    <motion.button
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={handleInstall}
      className="fixed bottom-5 left-5 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#141414] text-white text-xs font-bold shadow-xl border border-white/15 hover:bg-[#FF5A1F] transition cursor-pointer"
    >
      <Download className="w-4 h-4 text-[#FF5A1F]" />
      Install ZestCraft App
    </motion.button>
  );
}
