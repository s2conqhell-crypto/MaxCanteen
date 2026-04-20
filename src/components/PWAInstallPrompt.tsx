import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Download, X, Smartphone, CheckCircle } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);
  const [isLocalhost] = useState(
    () => window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  );

  useEffect(() => {
    // Already running in standalone mode — nothing to do
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    // Don't show if user already dismissed this session
    if (sessionStorage.getItem('pwa-install-dismissed')) return;

    // Listen for the browser's install prompt (HTTPS / production)
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setTimeout(() => setVisible(true), 2000);
    };
    window.addEventListener('beforeinstallprompt', handler);

    // Track when the app is actually installed
    const installedHandler = () => {
      setIsInstalled(true);
      setVisible(false);
      setDeferredPrompt(null);
    };
    window.addEventListener('appinstalled', installedHandler);

    // On localhost show the install card after a short delay (for testing)
    if (isLocalhost) {
      setTimeout(() => setVisible(true), 2000);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', installedHandler);
    };
  }, [isLocalhost]);

  const handleInstall = async () => {
    setIsInstalling(true);
    try {
      if (isLocalhost && !deferredPrompt) {
        // Simulate install on localhost for testing
        await new Promise(resolve => setTimeout(resolve, 1500));
        localStorage.setItem('pwa-installed-localhost', 'true');
        setIsInstalled(true);
        setVisible(false);
        setTimeout(() => {
          alert('✓ App installed! The app will now open in standalone mode.');
          window.location.reload();
        }, 500);
        return;
      }

      if (!deferredPrompt) return;

      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === 'accepted') {
        setIsInstalled(true);
        setVisible(false);
        setDeferredPrompt(null);
        setTimeout(() => {
          alert('✓ App installed! Look for Max Canteen on your home screen or app drawer.');
        }, 500);
      } else {
        setDismissed(true);
        sessionStorage.setItem('pwa-install-dismissed', '1');
      }
    } catch (err) {
      console.error('PWA installation failed:', err);
    } finally {
      setIsInstalling(false);
    }
  };

  const handleDismiss = () => {
    setVisible(false);
    setDismissed(true);
    sessionStorage.setItem('pwa-install-dismissed', '1');
  };

  // Hide if already installed, dismissed, or no prompt available (non-localhost)
  if (isInstalled || dismissed) return null;
  if (!deferredPrompt && !isLocalhost) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: 'spring', damping: 22, stiffness: 220 }}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-4 right-4 lg:bottom-6 lg:left-auto lg:right-6 lg:w-96 z-50"
        >
          <div className="bg-white rounded-3xl shadow-2xl shadow-slate-900/15 border border-slate-100 p-5 flex items-start gap-4">
            <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center flex-shrink-0">
              <Smartphone className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-slate-900">Install Max Canteen</p>
              <p className="text-xs text-slate-500 font-medium mt-0.5 leading-relaxed">
                Add to your home screen for faster access, offline support, and a native app experience.
              </p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleInstall}
                  disabled={isInstalling}
                  className="flex items-center gap-1.5 px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl shadow-sm shadow-blue-200 active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isInstalling ? (
                    <>
                      <div className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Installing...
                    </>
                  ) : (
                    <>
                      <Download className="h-3.5 w-3.5" />
                      Install
                    </>
                  )}
                </button>
                <button
                  onClick={handleDismiss}
                  className="px-4 py-2 text-xs font-bold text-slate-500 rounded-xl hover:bg-slate-50 transition-colors"
                >
                  Not now
                </button>
              </div>
            </div>
            <button
              onClick={handleDismiss}
              className="p-1.5 text-slate-300 hover:text-slate-500 rounded-lg transition-colors flex-shrink-0 -mt-0.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}

      {isInstalled && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: 'spring', damping: 22, stiffness: 220 }}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] left-4 right-4 lg:bottom-6 lg:left-auto lg:right-6 lg:w-96 z-50"
        >
          <div className="bg-green-50 rounded-3xl shadow-2xl shadow-slate-900/15 border border-green-200 p-5 flex items-start gap-4">
            <div className="w-12 h-12 bg-green-100 rounded-2xl flex items-center justify-center flex-shrink-0">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-green-900">App Installed!</p>
              <p className="text-xs text-green-700 font-medium mt-0.5">
                Max Canteen is ready to use. Open it from your home screen or app drawer.
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
