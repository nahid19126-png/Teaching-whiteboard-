import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaEnvironmentInfo {
  isStandalone: boolean;
  isIOS: boolean;
  isInIframe: boolean;
  isSecureContext: boolean;
  supportsServiceWorker: boolean;
}

export function detectPwaEnvironment(env?: {
  matchMediaStandalone?: boolean;
  navigatorStandalone?: boolean;
  userAgent?: string;
  inIframe?: boolean;
  isSecureContext?: boolean;
  hasServiceWorker?: boolean;
}): PwaEnvironmentInfo {
  const win = typeof window !== 'undefined' ? window : undefined;
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;

  const isStandalone =
    env?.matchMediaStandalone ??
    Boolean(
      win?.matchMedia?.('(display-mode: standalone)').matches ||
        (nav as unknown as { standalone?: boolean } | undefined)?.standalone === true
    );

  const ua = (env?.userAgent ?? nav?.userAgent ?? '').toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua);

  let isInIframe = false;
  if (typeof env?.inIframe === 'boolean') {
    isInIframe = env.inIframe;
  } else if (win) {
    try {
      isInIframe = win.self !== win.top;
    } catch {
      isInIframe = true;
    }
  }

  const isSecureContext =
    env?.isSecureContext ??
    (win
      ? Boolean(
          win.isSecureContext ||
            win.location?.hostname === 'localhost' ||
            win.location?.hostname === '127.0.0.1'
        )
      : false);

  const supportsServiceWorker =
    env?.hasServiceWorker ?? Boolean(nav && 'serviceWorker' in nav);

  return {
    isStandalone,
    isIOS,
    isInIframe,
    isSecureContext,
    supportsServiceWorker,
  };
}

export type ServiceWorkerStatus =
  | 'idle'
  | 'registered'
  | 'unsupported'
  | 'restricted';

export async function registerAppServiceWorker(
  swUrl = './sw.js'
): Promise<ServiceWorkerStatus> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'unsupported';
  }
  const env = detectPwaEnvironment();
  if (!env.supportsServiceWorker || !env.isSecureContext) {
    return 'unsupported';
  }

  try {
    await navigator.serviceWorker.register(swUrl, { scope: './' });
    const readyReg = await navigator.serviceWorker.ready;
    const worker = readyReg.active || navigator.serviceWorker.controller;
    if (worker && typeof performance !== 'undefined') {
      const resourceUrls = performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter(
          (url) =>
            url.startsWith(window.location.origin) ||
            url.startsWith('https://fonts.googleapis.com') ||
            url.startsWith('https://fonts.gstatic.com')
        );
      worker.postMessage({
        type: 'CACHE_URLS',
        urls: [window.location.href, ...Array.from(new Set(resourceUrls))],
      });
    }
    return 'registered';
  } catch {
    // Gracefully handle sandboxed iframes, opaque origins, or restricted preview contexts
    return 'restricted';
  }
}

export function initServiceWorkerOnLoad(
  onStatus?: (status: ServiceWorkerStatus) => void
): () => void {
  if (typeof window === 'undefined') return () => {};

  const run = () => {
    void registerAppServiceWorker('./sw.js').then((status) => {
      onStatus?.(status);
    });
  };

  if (document.readyState === 'complete') {
    run();
    return () => {};
  }

  window.addEventListener('load', run, { once: true });
  return () => window.removeEventListener('load', run);
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [envInfo, setEnvInfo] = useState<PwaEnvironmentInfo>(() =>
    detectPwaEnvironment()
  );
  const [swStatus, setSwStatus] = useState<ServiceWorkerStatus>('idle');

  useEffect(() => {
    setEnvInfo(detectPwaEnvironment());

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration('./')
        .then((reg) => {
          if (reg) setSwStatus('registered');
        })
        .catch(() => {
          setSwStatus('restricted');
        });
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setEnvInfo((prev) => ({ ...prev, isStandalone: true }));
    };

    const mql = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setEnvInfo((prev) => ({ ...prev, isStandalone: true }));
        setDeferredPrompt(null);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mql?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      mql?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<
    'accepted' | 'dismissed' | 'unavailable'
  > => {
    if (!deferredPrompt) return 'unavailable';
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice?.outcome === 'accepted') {
        setEnvInfo((prev) => ({ ...prev, isStandalone: true }));
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled: envInfo.isStandalone,
    isIOS: envInfo.isIOS,
    isInIframe: envInfo.isInIframe,
    swStatus,
    promptInstall,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
