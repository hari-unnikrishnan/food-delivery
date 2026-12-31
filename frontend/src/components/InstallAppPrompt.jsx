import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';

export default function InstallAppPrompt() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches
      || window.navigator.standalone === true;
    const appleMobile = /iPhone|iPad|iPod/.test(window.navigator.userAgent)
      || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    setIsInstalled(standalone);
    setIsIos(appleMobile);

    const handleInstallAvailable = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleInstallAvailable);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallAvailable);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!installPrompt) {
      setShowIosHelp(true);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setIsInstalled(true);
      setInstallPrompt(null);
    } catch (error) {
      console.error('Could not show the app installation prompt.', error);
      setInstallPrompt(null);
      setShowIosHelp(true);
    }
  };

  if (isInstalled || isDismissed || (!installPrompt && !isIos)) return null;

  return (
    <>
      <aside className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-md rounded-2xl border border-neutral-200 bg-white p-4 shadow-2xl shadow-black/15 sm:bottom-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF4EE] text-[#FF5A1F]">
            <Download className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold text-sm text-[#141414]">Install ZestCraft</p>
            <p className="mt-1 text-xs leading-5 text-neutral-600">
              Add the app to your home screen for quick access. Internet is required for live ordering.
            </p>
            <button
              type="button"
              onClick={installApp}
              className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#E04810]"
            >
              {isIos && !installPrompt && <Share className="h-3.5 w-3.5" />}
              {isIos && !installPrompt ? 'How to add to Home Screen' : 'Install app'}
            </button>
          </div>
          <button
            type="button"
            aria-label="Dismiss install prompt"
            onClick={() => setIsDismissed(true)}
            className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {showIosHelp && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-3 sm:items-center">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="ios-install-title" className="font-extrabold text-lg text-[#141414]">
                  Add ZestCraft to your {isIos ? 'iPhone' : 'phone'}
                </h2>
                <p className="mt-2 text-sm text-neutral-600">{isIos ? 'In Safari:' : 'In Chrome:'}</p>
              </div>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => setShowIosHelp(false)}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-neutral-700">
              {isIos ? (
                <>
                  <li>Tap the Share button in Safari.</li>
                  <li>Choose <span className="font-bold">Add to Home Screen</span>.</li>
                  <li>Tap <span className="font-bold">Add</span> to install.</li>
                </>
              ) : (
                <>
                  <li>Tap Chrome's three-dot menu.</li>
                  <li>Choose <span className="font-bold">Install app</span> or <span className="font-bold">Add to Home screen</span>.</li>
                  <li>Confirm to install.</li>
                </>
              )}
            </ol>
            <p className="mt-4 text-xs text-neutral-500">Install from the live HTTPS website. Ordering and tracking still need an internet connection.</p>
          </section>
        </div>
      )}
    </>
  );
}
