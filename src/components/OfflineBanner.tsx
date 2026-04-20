import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { WifiOff, Wifi } from 'lucide-react';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

export default function OfflineBanner() {
  const { isOnline } = useNetworkStatus();
  const [showBackOnline, setShowBackOnline] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true);
    }
    if (isOnline && wasOffline) {
      setShowBackOnline(true);
      const t = setTimeout(() => {
        setShowBackOnline(false);
        setWasOffline(false);
      }, 2000);
      return () => clearTimeout(t);
    }
  }, [isOnline, wasOffline]);

  const visible = !isOnline || showBackOnline;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          transition={{ type: 'spring', damping: 20, stiffness: 200 }}
          className={`
            fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] left-4 right-4
            lg:bottom-4 lg:left-auto lg:right-4 lg:w-80
            z-40 rounded-2xl px-4 py-3 flex items-center gap-3 shadow-xl
            ${isOnline ? 'bg-green-500 text-white' : 'bg-slate-900 text-white'}
          `}
        >
          {isOnline
            ? <Wifi className="h-4 w-4 flex-shrink-0" />
            : <WifiOff className="h-4 w-4 flex-shrink-0" />}
          <span className="text-sm font-bold">
            {isOnline
              ? 'Back online'
              : 'You are offline — some features unavailable'}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
