/**
 * Tehran Timezone (Asia/Tehran) + Persian (Jalali) & Gregorian Date Engine
 */

export const TEHRAN_TIMEZONE = 'Asia/Tehran';

const PERSIAN_DIGITS_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

export function toEnglishDigits(input: string): string {
  return input.replace(/[۰-۹٠-٩]/g, (d) => PERSIAN_DIGITS_MAP[d] ?? d);
}

/**
 * Returns current date in Asia/Tehran as YYYY-MM-DD (Gregorian)
 */
export function getTehranTodayGregorian(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Returns current time in Asia/Tehran as HH:mm
 */
export function getTehranTimeNow(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: TEHRAN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return formatter.format(now);
}

/**
 * Converts a Gregorian YYYY-MM-DD string or Date to Persian Jalali date string (e.g. 1405/09/18)
 */
export function toJalaliDate(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(`${input}T12:00:00+03:30`) : input;
  if (Number.isNaN(date.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
    timeZone: TEHRAN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  return `${year}/${month}/${day}`;
}

export function formatJalaliFull(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(`${input}T12:00:00+03:30`) : input;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: TEHRAN_TIMEZONE,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function formatTehranDateTime(date: Date | { toDate?: () => Date } | null | undefined): {
  jalali: string;
  gregorian: string;
  time: string;
} {
  if (!date) return { jalali: '—', gregorian: '—', time: '—' };
  const d = typeof (date as { toDate?: () => Date }).toDate === 'function'
    ? (date as { toDate: () => Date }).toDate()
    : (date as Date);
  if (!(d instanceof Date) || Number.isNaN(d.getTime())) {
    return { jalali: '—', gregorian: '—', time: '—' };
  }
  const gregorian = new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: TEHRAN_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  const jalali = toJalaliDate(d);
  return { jalali, gregorian, time };
}

export function timeStringToMinutes(time: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return -1;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return -1;
  return h * 60 + m;
}

export function formatMinutesToHoursText(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (m === 0) return `${h} ساعت`;
  return `${h} ساعت و ${m} دقیقه`;
}

export function formatMinutesClock(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Returns [startGregorian, endGregorian] for the current Iranian week (Saturday to Friday) in Asia/Tehran
 */
export function getTehranWeekRange(now: Date = new Date()): {
  weekStart: string;
  weekEnd: string;
  days: string[];
} {
  const todayStr = getTehranTodayGregorian(now);
  const anchor = new Date(`${todayStr}T12:00:00Z`);
  // JS getUTCDay: 0=Sun, 1=Mon, ..., 6=Sat. Iranian week starts Saturday (6).
  const day = anchor.getUTCDay();
  const offsetFromSaturday = (day + 1) % 7;
  const start = new Date(anchor);
  start.setUTCDate(anchor.getUTCDate() - offsetFromSaturday);

  const days: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    days.push(d.toISOString().slice(0, 10));
  }
  return {
    weekStart: days[0],
    weekEnd: days[6],
    days,
  };
}

/**
 * Checks whether two intervals [startA, endA) and [startB, endB) overlap
 */
export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  return startA < endB && startB < endA;
}

/**
 * Computes weekly completion metrics based strictly on approved / founder-verified minutes
 */
export function calculateWeeklyProgress(
  approvedMinutes: number,
  requiredWeeklyMinutes: number,
): {
  requiredHours: number;
  approvedHours: number;
  missingHours: number;
  percentage: number;
  isSufficient: boolean;
} {
  const req = Math.max(1, requiredWeeklyMinutes);
  const app = Math.max(0, approvedMinutes);
  const missing = Math.max(0, req - app);
  const percentage = Math.min(100, Math.round((app / req) * 100));
  return {
    requiredHours: Number((req / 60).toFixed(1)),
    approvedHours: Number((app / 60).toFixed(1)),
    missingHours: Number((missing / 60).toFixed(1)),
    percentage,
    isSufficient: app >= req,
  };
}
