export type DesktopPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getDesktopNotificationPermission(): DesktopPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function registerNotificationWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/sw.js');
    if (existing) return existing;
    return await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  } catch {
    return null;
  }
}

export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
  // Browsers block audio before the page has received a user gesture.
  // Skip the optional chime instead of creating a context that triggers autoplay warnings.
  if (!navigator.userActivation?.hasBeenActive) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(659.25, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.12);
    gain1.gain.setValueAtTime(0.06, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.36);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 500);
  } catch {
    // Browser autoplay policy may block chime before gesture
  }
}

export async function showWindowsDesktopNotification(params: {
  id: string;
  title: string;
  body: string;
  onClick?: () => void;
}): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions = {
    body: params.body,
    icon: `${import.meta.env.BASE_URL}caspian-official-logo.webp`,
    badge: `${import.meta.env.BASE_URL}caspian-official-logo.webp`,
    tag: `caspian-${params.id}`,
    dir: 'rtl',
    lang: 'fa',
    requireInteraction: false,
  };

  // Prefer ServiceWorker showNotification for native Windows 10/11 Action Center delivery
  try {
    if ('serviceWorker' in navigator) {
      const reg = await registerNotificationWorker();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(params.title, options);
        playNotificationChime();
        return true;
      }
    }
  } catch {
    // Fallback cleanly to standard Notification constructor
  }

  try {
    const notif = new Notification(params.title, options);
    notif.onclick = () => {
      window.focus();
      notif.close();
      params.onClick?.();
    };
    playNotificationChime();
    return true;
  } catch {
    return false;
  }
}

export async function requestWindowsNotificationPermission(): Promise<DesktopPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await registerNotificationWorker();
      await showWindowsDesktopNotification({
        id: `welcome-${Date.now()}`,
        title: 'اعلان‌های ویندوز کاسپین فعال شد',
        body: 'از این پس تمامی اعلان‌های فعالیت، تیکت، جلسه و اطلاعیه‌های مهم مستقیماً روی دسکتاپ ویندوز شما نمایش داده می‌شوند.',
      });
    }
    return result;
  } catch {
    return Notification.permission;
  }
}
