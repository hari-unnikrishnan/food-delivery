import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download } from 'lucide-react';

export function SplashLogo3D() {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 1650);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.04 }}
          transition={{ duration: 0.45, ease: 'easeInOut' }}
          className="fixed inset-0 z-[9999] bg-[#141414] flex flex-col items-center justify-center select-none"
          style={{ perspective: '1000px' }}
        >
          {/* Ambient glow */}
          <motion.div
            animate={{ scale: [0.9, 1.15, 1], opacity: [0.25, 0.5, 0.35] }}
            transition={{ duration: 1.4, ease: 'easeOut' }}
            className="absolute w-64 h-64 rounded-full bg-[#FF5A1F]/30 blur-3xl pointer-events-none"
          />

          {/* 3D Rotating Z Logo */}
          <motion.div
            initial={{ rotateY: -180, rotateX: 25, scale: 0.4, opacity: 0 }}
            animate={{ rotateY: 0, rotateX: 0, scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 14, duration: 0.9 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative w-28 h-28 rounded-3xl shadow-2xl shadow-[#FF5A1F]/40"
          >
            <img src={`${import.meta.env.BASE_URL}z-logo.svg`} alt="ZestCraft Z Logo" className="w-full h-full rounded-3xl" />
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35, duration: 0.45 }}
            className="mt-5 text-center"
          >
            <p className="text-2xl font-extrabold tracking-tight text-white">
              Zest<span className="text-[#FF5A1F]">Craft</span>
            </p>
            <p className="text-xs text-neutral-400 mt-1 tracking-widest uppercase">Artisanal Delivery</p>
          </motion.div>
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
