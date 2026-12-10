export type AppErrorCode =
  | 'NET-001'
  | 'AUTH-001'
  | 'AUTH-002'
  | 'AUTH-003'
  | 'ACCESS-001'
  | 'DATA-001'
  | 'DATA-002'
  | 'FILE-001'
  | 'RATE-001'
  | 'INPUT-001'
  | 'SYS-001';

export interface AppErrorDetails {
  code: AppErrorCode;
  title: string;
  message: string;
  retryable: boolean;
}

export class CaspianAppError extends Error {
  readonly details: AppErrorDetails;

  constructor(details: AppErrorDetails) {
    super(details.message);
    this.name = 'CaspianAppError';
    this.details = details;
  }
}

const ERROR_CATALOG: Record<AppErrorCode, AppErrorDetails> = {
  'NET-001': { code: 'NET-001', title: 'اتصال اینترنت برقرار نیست', message: 'ارتباط شما با سامانه قطع شده است. اتصال اینترنت خود را بررسی کنید و دوباره تلاش کنید.', retryable: true },
  'AUTH-001': { code: 'AUTH-001', title: 'اطلاعات ورود صحیح نیست', message: 'ایمیل یا رمز عبور واردشده صحیح نیست. اطلاعات را بررسی و دوباره تلاش کنید.', retryable: false },
  'AUTH-002': { code: 'AUTH-002', title: 'نشست ورود منقضی شده است', message: 'برای ادامه، یک‌بار از حساب خارج شوید و دوباره وارد شوید.', retryable: true },
  'AUTH-003': { code: 'AUTH-003', title: 'ورود موقتاً محدود شده است', message: 'تعداد تلاش‌های ورود بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.', retryable: true },
  'ACCESS-001': { code: 'ACCESS-001', title: 'دسترسی مجاز نیست', message: 'شما مجوز انجام این عملیات را ندارید. در صورت نیاز با مدیریت سامانه تماس بگیرید.', retryable: false },
  'DATA-001': { code: 'DATA-001', title: 'دریافت اطلاعات ناموفق بود', message: 'دریافت اطلاعات با مشکل روبه‌رو شد. اتصال خود را بررسی و دوباره تلاش کنید.', retryable: true },
  'DATA-002': { code: 'DATA-002', title: 'ذخیره اطلاعات ناموفق بود', message: 'اطلاعات ذخیره نشد. لطفاً دوباره تلاش کنید.', retryable: true },
  'FILE-001': { code: 'FILE-001', title: 'بارگذاری فایل ناموفق بود', message: 'فایل بارگذاری نشد. نوع و حجم فایل را بررسی کنید و دوباره تلاش کنید.', retryable: true },
  'RATE-001': { code: 'RATE-001', title: 'تعداد درخواست‌ها بیش از حد مجاز است', message: 'درخواست‌های زیادی ارسال شده است. کمی صبر کنید و دوباره تلاش کنید.', retryable: true },
  'INPUT-001': { code: 'INPUT-001', title: 'اطلاعات واردشده معتبر نیست', message: 'بعضی از اطلاعات واردشده صحیح نیستند. موارد را بررسی کنید.', retryable: false },
  'SYS-001': { code: 'SYS-001', title: 'انجام عملیات ممکن نشد', message: 'در حال حاضر انجام این عملیات ممکن نیست. چند لحظه دیگر دوباره تلاش کنید.', retryable: true },
};

function readErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return '';
  const candidate = error as { code?: unknown; message?: unknown; name?: unknown };
  return typeof candidate.code === 'string' ? candidate.code.toLowerCase() : '';
}

function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const code = readErrorCode(error);
  if (['auth/network-request-failed', 'unavailable', 'deadline-exceeded', 'functions/unavailable'].includes(code)) return true;
  if (error instanceof TypeError && /fetch|network|load failed/i.test(error.message)) return true;
  return false;
}

function isSafePersianMessage(error: unknown): string | null {
  if (!(error instanceof Error) || error.name === 'FirebaseError' || error.name === 'CaspianAppError') return null;
  const message = error.message.trim();
  if (!message || message.length > 180 || !/[\u0600-\u06FF]/.test(message)) return null;
  if (/(firebase|firestore|storage|https?:\/\/|\.com|\.ir|\/users\/|\/roles\/|permission-denied|stack| at )/i.test(message)) return null;
  return message;
}

export function getAppError(error: unknown, fallback: AppErrorCode = 'SYS-001'): AppErrorDetails {
  if (error instanceof CaspianAppError) return error.details;
  if (isNetworkFailure(error)) return ERROR_CATALOG['NET-001'];

  const code = readErrorCode(error);
  if (['auth/wrong-password', 'auth/user-not-found', 'auth/invalid-credential', 'auth/invalid-login-credentials'].includes(code)) return ERROR_CATALOG['AUTH-001'];
  if (['auth/too-many-requests'].includes(code)) return ERROR_CATALOG['AUTH-003'];
  if (['auth/unauthenticated', 'unauthenticated'].includes(code)) return ERROR_CATALOG['AUTH-002'];
  if (['permission-denied', 'storage/unauthorized', 'auth/operation-not-allowed'].includes(code)) return ERROR_CATALOG['ACCESS-001'];
  if (['resource-exhausted', 'auth/quota-exceeded'].includes(code)) return ERROR_CATALOG['RATE-001'];
  if (['storage/canceled', 'storage/retry-limit-exceeded', 'storage/unknown'].includes(code)) return ERROR_CATALOG['FILE-001'];
  if (['invalid-argument', 'auth/invalid-email', 'auth/weak-password'].includes(code)) return ERROR_CATALOG['INPUT-001'];
  if (['not-found'].includes(code)) return ERROR_CATALOG['DATA-001'];
  if (['already-exists', 'aborted'].includes(code)) return ERROR_CATALOG['DATA-002'];

  const safeMessage = isSafePersianMessage(error);
  if (safeMessage) return { ...ERROR_CATALOG[fallback], message: safeMessage };
  return ERROR_CATALOG[fallback];
}

export function toUserMessage(error: unknown, fallback: AppErrorCode = 'SYS-001'): string {
  return getAppError(error, fallback).message;
}

export function createAppError(code: AppErrorCode): CaspianAppError {
  return new CaspianAppError(ERROR_CATALOG[code]);
}

export function getErrorCode(error: unknown, fallback: AppErrorCode = 'SYS-001'): AppErrorCode {
  return getAppError(error, fallback).code;
}
