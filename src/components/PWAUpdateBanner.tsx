import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { RefreshCw, X } from 'lucide-react';

export default function PWAUpdateBanner() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const onUpdate = () => setUpdateAvailable(true);
    const onOffline = () => {
      setOfflineReady(true);
      // Auto-hide the "ready to work offline" message after 4 seconds
      setTimeout(() => setOfflineReady(false), 4000);
    };

    window.addEventListener('pwa-update-available', onUpdate);
    window.addEventListener('pwa-offline-ready', onOffline);
    return () => {
      window.removeEventListener('pwa-update-available', onUpdate);
      window.removeEventListener('pwa-offline-ready', onOffline);
    };
  }, []);

  const handleUpdate = async () => {
    setUpdating(true);
    const updateSW = (window as any).__pwaUpdateSW;
    if (typeof updateSW === 'function') {
      await updateSW(true);
    } else {
      // Fallback: hard reload
      window.location.reload();
    }
  };

  const handleDismiss = () => {
    setUpdateAvailable(false);
  };

  const visible = updateAvailable || offlineReady;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          transition={{ type: 'spring', damping: 22, stiffness: 220 }}
          className="fixed top-0 left-0 right-0 z-[60] flex justify-center px-4 pt-3"
        >
          {updateAvailable ? (
            <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-xl max-w-sm w-full">
              <RefreshCw className={`h-4 w-4 flex-shrink-0 text-blue-400 ${updating ? 'animate-spin' : ''}`} />
              <p className="text-sm font-bold flex-1">
                {updating ? 'Updating…' : 'New version available'}
              </p>
              {!updating && (
                <>
                  <button
                    onClick={handleUpdate}
                    className="text-xs font-black text-blue-400 hover:text-blue-300 transition-colors px-1"
                  >
                    Reload
                  </button>
                  <button
                    onClick={handleDismiss}
                    className="p-1 text-slate-400 hover:text-white transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="bg-green-600 text-white rounded-2xl px-4 py-3 flex items-center gap-3 shadow-xl max-w-sm w-full">
              <div className="w-2 h-2 bg-green-300 rounded-full flex-shrink-0" />
              <p className="text-sm font-bold">Ready to work offline</p>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
