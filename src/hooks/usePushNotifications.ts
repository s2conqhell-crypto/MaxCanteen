import { useState, useEffect, useCallback } from 'react';

const VAPID_PUBLIC_KEY = import.meta.env.VITE_VAPID_PUBLIC_KEY ?? '';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

// ── iOS detection helpers ─────────────────────────────────────────────────────

function getIOSVersion(): number | null {
  if (typeof navigator === 'undefined') return null;
  const match = navigator.userAgent.match(/OS (\d+)_/);
  return match ? parseInt(match[1], 10) : null;
}

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────

export type PushPermission = 'default' | 'granted' | 'denied' | 'unsupported';

/** Why push is not available on this device/context */
export type PushUnsupportedReason =
  | 'not-pwa'          // iOS: app not installed as PWA
  | 'ios-too-old'      // iOS < 16.4
  | 'no-push-manager'  // Browser doesn't support PushManager
  | 'no-service-worker'
  | null;              // supported

export interface UsePushNotificationsReturn {
  permission: PushPermission;
  isSubscribed: boolean;
  isLoading: boolean;
  isSupported: boolean;
  unsupportedReason: PushUnsupportedReason;
  /** True on iOS — requires PWA install + iOS 16.4+ */
  isIOS: boolean;
  /** True on iOS when app is NOT installed as PWA */
  requiresInstall: boolean;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function usePushNotifications(): UsePushNotificationsReturn {
  const [permission, setPermission] = useState<PushPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const ios = isIOS();
  const iosVersion = getIOSVersion();
  const standalone = isStandalone();

  // Determine support and reason
  const unsupportedReason: PushUnsupportedReason = (() => {
    if (typeof window === 'undefined') return 'no-service-worker';
    if (!('serviceWorker' in navigator)) return 'no-service-worker';
    // iOS-specific checks
    if (ios) {
      if (iosVersion !== null && iosVersion < 16) return 'ios-too-old';
      if (!standalone) return 'not-pwa'; // must be installed as PWA
    }
    if (!('PushManager' in window) || !('Notification' in window)) return 'no-push-manager';
    return null;
  })();

  const isSupported = unsupportedReason === null;
  const requiresInstall = ios && !standalone;

  useEffect(() => {
    if (!isSupported) {
      setPermission('unsupported');
      return;
    }
    setPermission(Notification.permission as PushPermission);
    navigator.serviceWorker.ready.then((reg) => {
      reg.pushManager.getSubscription().then((sub) => setIsSubscribed(!!sub));
    });
  }, [isSupported]);

  const subscribe = useCallback(async () => {
    if (!isSupported) return;
    setIsLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm as PushPermission);
      if (perm !== 'granted') return;

      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });

      const token = localStorage.getItem('token');
      await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(subscription.toJSON()),
      });

      setIsSubscribed(true);
    } catch (err) {
      console.error('[push] subscribe failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isSupported]);

  const unsubscribe = useCallback(async () => {
    if (!isSupported) return;
    setIsLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const subscription = await reg.pushManager.getSubscription();
      if (!subscription) return;

      await subscription.unsubscribe();

      const token = localStorage.getItem('token');
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });

      setIsSubscribed(false);
    } catch (err) {
      console.error('[push] unsubscribe failed:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isSupported]);

  return {
    permission,
    isSubscribed,
    isLoading,
    isSupported,
    unsupportedReason,
    isIOS: ios,
    requiresInstall,
    subscribe,
    unsubscribe,
  };
}
