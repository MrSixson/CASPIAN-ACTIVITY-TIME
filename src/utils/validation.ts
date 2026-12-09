import { z } from 'zod';

// Constants synced verbatim with firebase-blueprint.json
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const USERNAME_PATTERN = /^[a-zA-Z0-9_.\-]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_PATTERN = /^\d{2}:\d{2}$/;

export const registerSchema = z
  .object({
    firstName: z.string().trim().min(1, 'نام الزامی است').max(64),
    lastName: z.string().trim().min(1, 'نام خانوادگی الزامی است').max(64),
    username: z
      .string()
      .trim()
      .min(3, 'نام کاربری حداقل ۳ کاراکتر')
      .max(40, 'نام کاربری حداکثر ۴۰ کاراکتر')
      .regex(USERNAME_PATTERN, 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد، _، . و - باشد'),
    email: z.string().trim().email('فرمت ایمیل معتبر نیست').max(160),
    password: z.string().min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد').max(128),
    confirmPassword: z.string().min(8, 'تکرار رمز عبور الزامی است'),
    teamspeakUsername: z.string().trim().max(64).optional().default(''),
    discordUsername: z.string().trim().max(64).optional().default(''),
    invitationCode: z.string().trim().max(64).optional().default(''),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'رمز عبور و تکرار آن مطابقت ندارند',
    path: ['confirmPassword'],
  });

export const activitySubmissionSchema = z.object({
  dateGregorian: z.string().regex(DATE_PATTERN, 'تاریخ معتبر نیست'),
  startTime: z.string().regex(TIME_PATTERN, 'ساعت شروع معتبر نیست'),
  endTime: z.string().regex(TIME_PATTERN, 'ساعت پایان معتبر نیست'),
  category: z.string().trim().min(1, 'دسته‌بندی الزامی است').max(64),
  description: z.string().trim().min(5, 'توضیحات فعالیت حداقل باید ۵ کاراکتر باشد').max(1500),
  evidence: z.string().trim().max(600).optional().default(''),
  proofFileName: z
    .string()
    .trim()
    .min(1, 'آپلود عکس مدرک آنلاین بودن در TeamSpeak الزامی است')
    .max(180),
  imageDataUrl: z
    .string()
    .min(30, 'آپلود عکس مدرک آنلاین بودن در TeamSpeak الزامی است')
    .max(600000, 'حجم تصویر مدرک بیش از حد مجاز است')
    .refine(
      (val) => val.startsWith('data:image/'),
      'فرمت تصویر مدرک TeamSpeak معتبر نیست',
    ),
});

export const ticketSchema = z.object({
  type: z.enum(['RANK_REQUEST', 'SUPPORT', 'ACTIVITY_ISSUE', 'OTHER']),
  title: z.string().trim().min(3, 'عنوان تیکت حداقل باید ۳ کاراکتر باشد').max(140),
  requestedRankId: z.string().trim().max(64).optional().default(''),
  teamspeakUsername: z.string().trim().max(64).optional().default(''),
  discordUsername: z.string().trim().max(64).optional().default(''),
  inGameName: z.string().trim().max(64).optional().default(''),
  description: z.string().trim().min(10, 'توضیحات تیکت حداقل باید ۱۰ کاراکتر باشد').max(2000),
});

export const ticketReplySchema = z.object({
  content: z.string().trim().min(1, 'متن پیام نمی‌تواند خالی باشد').max(2000),
});

export const meetingSchema = z.object({
  title: z.string().trim().min(2, 'عنوان جلسه حداقل ۲ کاراکتر').max(140),
  description: z.string().trim().max(1000).optional().default(''),
  dateGregorian: z.string().regex(DATE_PATTERN, 'تاریخ معتبر نیست'),
  timeTehran: z.string().regex(TIME_PATTERN, 'ساعت معتبر نیست'),
  durationMinutes: z.number().min(5).max(600),
  platform: z.string().trim().min(1, 'بستر برگزاری الزامی است').max(64),
  meetingLink: z.string().trim().max(300).optional().default(''),
});

export const announcementSchema = z.object({
  title: z.string().trim().min(2, 'عنوان اطلاعیه الزامی است').max(160),
  description: z.string().trim().min(5, 'متن اطلاعیه حداقل ۵ کاراکتر').max(3000),
  priority: z.enum(['NORMAL', 'IMPORTANT', 'URGENT']),
  targetAudience: z.enum(['ALL_STAFF', 'MANAGEMENT', 'DEPARTMENT']),
  targetDepartmentId: z.string().trim().max(64).optional(),
});

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}
