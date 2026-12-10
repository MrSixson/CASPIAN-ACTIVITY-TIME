export type DesktopPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

const BASE_URL = import.meta.env.BASE_URL;
let notificationAudioContext: AudioContext | null = null;

function unlockNotificationAudio(): void {
  if (typeof window === 'undefined' || notificationAudioContext) return;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    notificationAudioContext = new AudioCtx();
    void notificationAudioContext.resume().catch(() => {
      // Audio remains disabled if the browser does not allow playback.
    });
  } catch {
    notificationAudioContext = null;
  }
}

// Create/resume audio only from a real user gesture to respect browser autoplay rules.
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlockNotificationAudio, {
    once: true,
    passive: true,
  });
  window.addEventListener('keydown', unlockNotificationAudio, { once: true });
}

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

  const workerUrl = `${BASE_URL}sw.js`;
  const workerScope = BASE_URL;

  try {
    const existing = await navigator.serviceWorker.getRegistration();
    const expectedScriptUrl = new URL(workerUrl, window.location.href).href;
    if (existing?.active?.scriptURL === expectedScriptUrl) {
      return existing;
    }
    return await navigator.serviceWorker.register(workerUrl, { scope: workerScope });
  } catch {
    return null;
  }
}

export function playNotificationChime(): void {
  const ctx = notificationAudioContext;
  // Never construct AudioContext here: notifications may arrive without user interaction.
  if (!ctx || ctx.state !== 'running') return;

  try {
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
  } catch {
    // Audio is optional; notification delivery must continue without it.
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

  const iconUrl = `${BASE_URL}caspian-official-logo.webp`;
  const options: NotificationOptions = {
    body: params.body,
    icon: iconUrl,
    badge: iconUrl,
    tag: `caspian-${params.id}`,
    dir: 'rtl',
    lang: 'fa',
    requireInteraction: false,
  };

  // Prefer ServiceWorker showNotification for native Windows 10/11 Action Center delivery.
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
    // Fall back to the standard Notification constructor.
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
