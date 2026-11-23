export type BrowserNotificationPermission = 'default' | 'granted' | 'denied' | 'unsupported';

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => null);
  }
  return swRegistrationPromise;
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    await registerNotificationServiceWorker();
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export async function dispatchBrowserPushNotification(params: {
  title: string;
  body: string;
  tag?: string;
  targetUrl?: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    const registration = await registerNotificationServiceWorker();
    if (registration && typeof registration.showNotification === 'function') {
      await registration.showNotification(params.title, {
        body: params.body,
        icon: '/icon.svg',
        badge: '/icon.svg',
        tag: params.tag ?? `formwerk-${Date.now()}`,
        data: { url: params.targetUrl ?? '/' },
      });
      return true;
    }

    const nativeNotif = new Notification(params.title, {
      body: params.body,
      icon: '/icon.svg',
      tag: params.tag ?? `formwerk-${Date.now()}`,
    });
    nativeNotif.onclick = () => {
      window.focus();
      nativeNotif.close();
    };
    return true;
  } catch {
    return false;
  }
}
