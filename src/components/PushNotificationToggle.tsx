import { useState } from 'react';
import { Bell, BellOff, BellRing, Smartphone, Info } from 'lucide-react';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface PushNotificationToggleProps {
  /** Compact mode shows just an icon button (for header/nav) */
  compact?: boolean;
  className?: string;
}

export default function PushNotificationToggle({
  compact = false,
  className,
}: PushNotificationToggleProps) {
  const {
    permission,
    isSubscribed,
    isLoading,
    isSupported,
    unsupportedReason,
    isIOS,
    requiresInstall,
    subscribe,
    unsubscribe,
  } = usePushNotifications();

  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Completely hide on unsupported browsers (non-iOS, no PushManager)
  if (!isSupported && !isIOS) return null;

  const handleToggle = () => {
    // iOS not installed as PWA — show install guide instead
    if (requiresInstall) {
      setShowIOSGuide(true);
      return;
    }
    if (isSubscribed) {
      unsubscribe();
    } else {
      subscribe();
    }
  };

  // ── Compact bell icon (header) ──────────────────────────────────────────────
  if (compact) {
    // iOS not installed — show info icon hinting at install
    if (requiresInstall) {
      return (
        <button
          onClick={() => setShowIOSGuide(true)}
          aria-label="How to enable notifications on iOS"
          className={cn('btn-icon relative', className)}
        >
          <Bell className="h-5 w-5" />
          <span className="absolute top-2 right-2 w-2 h-2 bg-amber-400 rounded-full ring-2 ring-white" />
          <IOSGuideModal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
        </button>
      );
    }

    if (!isSupported) return null;

    return (
      <button
        onClick={handleToggle}
        disabled={isLoading || permission === 'denied'}
        aria-label={isSubscribed ? 'Disable push notifications' : 'Enable push notifications'}
        title={
          permission === 'denied'
            ? 'Notifications blocked — enable in browser settings'
            : isSubscribed
              ? 'Notifications on — click to disable'
              : 'Enable notifications'
        }
        className={cn('btn-icon relative', isSubscribed && 'text-primary', className)}
      >
        {isLoading ? (
          <div className="h-5 w-5 border-2 border-current/30 border-t-current rounded-full animate-spin" />
        ) : isSubscribed ? (
          <BellRing className="h-5 w-5" />
        ) : permission === 'denied' ? (
          <BellOff className="h-5 w-5 text-slate-300" />
        ) : (
          <Bell className="h-5 w-5" />
        )}
        {isSubscribed && (
          <span className="absolute top-2 right-2 w-2 h-2 bg-primary rounded-full ring-2 ring-white" />
        )}
      </button>
    );
  }

  // ── Full card (Settings page) ───────────────────────────────────────────────

  // iOS not installed as PWA
  if (requiresInstall) {
    return (
      <div className={cn('rounded-2xl border-2 border-amber-100 bg-amber-50 p-4', className)}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
            <Smartphone className="h-5 w-5 text-amber-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-amber-900">Push Notifications</p>
            <p className="text-xs text-amber-700 mt-0.5">
              On iPhone, notifications require the app to be installed to your Home Screen.
            </p>
            <button
              onClick={() => setShowIOSGuide(true)}
              className="mt-2 text-xs font-bold text-amber-700 underline underline-offset-2"
            >
              How to install →
            </button>
          </div>
        </div>
        <IOSGuideModal open={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
      </div>
    );
  }

  // iOS 16.4+ installed as PWA — or non-iOS supported browser
  if (!isSupported) {
    // iOS too old
    if (unsupportedReason === 'ios-too-old') {
      return (
        <div className={cn('flex items-center gap-3 p-4 bg-slate-50 rounded-2xl', className)}>
          <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center flex-shrink-0">
            <BellOff className="h-5 w-5 text-slate-400" />
          </div>
          <div>
            <p className="text-sm font-bold text-text-main">Push Notifications</p>
            <p className="text-xs text-text-muted">Requires iOS 16.4 or later.</p>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div className={cn('flex items-center justify-between p-4 bg-slate-50 rounded-2xl', className)}>
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
            isSubscribed ? 'bg-primary/10' : 'bg-slate-100',
          )}
        >
          {isSubscribed ? (
            <BellRing className="h-5 w-5 text-primary" />
          ) : (
            <Bell className="h-5 w-5 text-slate-400" />
          )}
        </div>
        <div>
          <p className="text-sm font-bold text-text-main">Push Notifications</p>
          <p className="text-xs text-text-muted">
            {permission === 'denied'
              ? 'Blocked — enable in browser settings'
              : isSubscribed
                ? 'You will receive order updates'
                : 'Get notified when your order is ready'}
          </p>
        </div>
      </div>

      <button
        onClick={handleToggle}
        disabled={isLoading || permission === 'denied'}
        aria-label={isSubscribed ? 'Disable push notifications' : 'Enable push notifications'}
        aria-pressed={isSubscribed}
        className={cn(
          'relative w-12 h-6 rounded-full transition-colors duration-200 flex-shrink-0',
          isSubscribed ? 'bg-primary' : 'bg-slate-200',
          (isLoading || permission === 'denied') && 'opacity-50 cursor-not-allowed',
        )}
      >
        <div
          className={cn(
            'absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200',
            isSubscribed ? 'translate-x-6' : 'translate-x-0.5',
          )}
        />
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="h-3 w-3 border-2 border-white/40 border-t-white rounded-full animate-spin" />
          </div>
        )}
      </button>
    </div>
  );
}

// ── iOS Install Guide Modal ───────────────────────────────────────────────────

function IOSGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const steps = [
    { icon: '⬆️', text: 'Tap the Share button at the bottom of Safari' },
    { icon: '📲', text: 'Scroll down and tap "Add to Home Screen"' },
    { icon: '✅', text: 'Tap "Add" in the top-right corner' },
    { icon: '🔔', text: 'Open the app from your Home Screen and enable notifications' },
  ];

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm"
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="relative bg-white rounded-t-[2rem] sm:rounded-2xl w-full max-w-sm shadow-2xl p-6"
            style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 24px)' }}
          >
            {/* Drag handle */}
            <div className="sm:hidden w-10 h-1.5 bg-slate-200 rounded-full mx-auto mb-5" />

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <Info className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-base font-black text-slate-900">Enable Notifications on iPhone</p>
                <p className="text-xs text-slate-500">Requires iOS 16.4+</p>
              </div>
            </div>

            <div className="space-y-3 mb-6">
              {steps.map((step, i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="text-xl flex-shrink-0 w-8 text-center">{step.icon}</span>
                  <p className="text-sm text-slate-700 font-medium pt-0.5">{step.text}</p>
                </div>
              ))}
            </div>

            <div className="bg-amber-50 border border-amber-100 rounded-xl p-3 mb-5">
              <p className="text-xs text-amber-700 font-medium">
                <strong>Note:</strong> Push notifications on iPhone only work when Max Canteen is installed as an app on your Home Screen and opened from there.
              </p>
            </div>

            <button
              onClick={onClose}
              className="btn-primary w-full"
            >
              Got it
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
