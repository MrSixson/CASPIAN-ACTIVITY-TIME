import type { Timestamp } from 'firebase/firestore';

export type AccountStatus = 'PENDING' | 'APPROVED' | 'SUSPENDED' | 'REJECTED';

export type ActivityStatus =
  | 'PENDING'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'VERIFIED_BY_FOUNDER';

export type VerificationAction =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'VERIFIED_BY_FOUNDER';

export type ChannelType =
  | 'PUBLIC_STAFF'
  | 'MANAGEMENT'
  | 'ADMINISTRATION'
  | 'MEDIA'
  | 'DEPARTMENT'
  | 'DIRECT';

export type MeetingStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type RsvpStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED';

export type DocumentType =
  | 'MEETING_SUMMARY'
  | 'MANAGEMENT_DECISION'
  | 'OFFICIAL_INSTRUCTION'
  | 'STAFF_DOCUMENT'
  | 'INTERNAL_REPORT';

export type AnnouncementPriority = 'NORMAL' | 'IMPORTANT' | 'URGENT';
export type AnnouncementAudience = 'ALL_STAFF' | 'MANAGEMENT' | 'DEPARTMENT';

export type TicketType = 'RANK_REQUEST' | 'SUPPORT' | 'ACTIVITY_ISSUE' | 'OTHER';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';

export type PermissionKey =
  | 'account_management'
  | 'staff_management'
  | 'activity_management'
  | 'activity_verification'
  | 'founder_verification'
  | 'ticket_management'
  | 'meeting_management'
  | 'document_management'
  | 'internal_chat'
  | 'announcement_management'
  | 'notification_management'
  | 'audit_logs'
  | 'system_configuration';

export interface PermissionMeta {
  id: PermissionKey;
  category: string;
  labelFa: string;
  descriptionFa: string;
}

export const PERMISSION_CATALOG: PermissionMeta[] = [
  {
    id: 'account_management',
    category: 'مدیریت حساب‌ها',
    labelFa: 'تأیید و مدیریت حساب‌های کاربری',
    descriptionFa: 'تأیید، رد، تعلیق و ویرایش وضعیت حساب‌های ثبت‌نام‌شده',
  },
  {
    id: 'staff_management',
    category: 'مدیریت کادر',
    labelFa: 'مدیریت اعضای کادر و دپارتمان‌ها',
    descriptionFa: 'ایجاد و ویرایش پروفایل کادر، تغییر دپارتمان و رنک',
  },
  {
    id: 'activity_management',
    category: 'مدیریت فعالیت',
    labelFa: 'پایش و گزارش‌گیری فعالیت‌ها',
    descriptionFa: 'مشاهده آمار فعالیت کل کادر و گزارش‌های نقصان ساعت',
  },
  {
    id: 'activity_verification',
    category: 'تأیید فعالیت',
    labelFa: 'بررسی و تأیید گزارش‌های فعالیت',
    descriptionFa: 'بررسی، تأیید اولیه یا رد گزارش‌های فعالیت سایر اعضا',
  },
  {
    id: 'founder_verification',
    category: 'تأیید نهایی بنیان‌گذار',
    labelFa: 'تأیید و رد نهایی گزارشات فعالیت (انحصاری Caspian Founder)',
    descriptionFa: 'تأیید یا رد گزارش‌های فعالیت کل کادر توسط بنیان‌گذار',
  },
  {
    id: 'ticket_management',
    category: 'مدیریت تیکت‌ها',
    labelFa: 'پاسخگویی و مدیریت تیکت‌ها و اعطای رنک',
    descriptionFa: 'بررسی تیکت‌های درخواست ثبت رنک و پشتیبانی، پاسخگویی و تغییر وضعیت تیکت‌ها',
  },
  {
    id: 'meeting_management',
    category: 'مدیریت جلسات',
    labelFa: 'برنامه‌ریزی و مدیریت جلسات',
    descriptionFa: 'ایجاد، ویرایش، لغو جلسات رسمی و ارسال اعلان حضور',
  },
  {
    id: 'document_management',
    category: 'مدیریت اسناد',
    labelFa: 'آپلود و مدیریت اسناد PDF',
    descriptionFa: 'بارگذاری، ویرایش سطح دسترسی و حذف اسناد رسمی',
  },
  {
    id: 'internal_chat',
    category: 'ارتباطات داخلی',
    labelFa: 'ارسال پیام در کانال‌های داخلی',
    descriptionFa: 'دسترسی به ارسال پیام و مشارکت در چت سازمانی',
  },
  {
    id: 'announcement_management',
    category: 'مدیریت اطلاعیه‌ها',
    labelFa: 'انتشار اطلاعیه‌های رسمی',
    descriptionFa: 'ایجاد و انتشار اطلاعیه‌های عادی، مهم و فوری',
  },
  {
    id: 'notification_management',
    category: 'مدیریت اعلان‌ها',
    labelFa: 'ارسال و مدیریت اعلان‌های سیستمی',
    descriptionFa: 'ارسال هشدار فعالیت و اعلان‌های سراسری به کادر',
  },
  {
    id: 'audit_logs',
    category: 'گزارش‌های امنیتی',
    labelFa: 'مشاهده لاگ‌های ممیزی (Audit Logs)',
    descriptionFa: 'بازبینی تاریخچه تغییر رنک، ورودها و اقدامات مدیریتی',
  },
  {
    id: 'system_configuration',
    category: 'پیکربندی سیستم',
    labelFa: 'تنظیمات کلان، رنک‌ها و دسترسی‌ها',
    descriptionFa: 'ساخت رنک سفارشی، تخصیص دسترسی و تنظیم حدنصاب ساعات',
  },
];

export const FOUNDER_EMAIL = 'aminjodaie314@gmail.com';

export interface StaffUser {
  uid: string;
  staffCode: string;
  firstName: string;
  lastName: string;
  username: string;
  photoURL?: string;
  teamspeakUsername?: string;
  discordUsername?: string;
  rankId: string;
  departmentId?: string;
  status: AccountStatus;
  totalApprovedMinutes: number;
  lastLoginAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  invitationCode?: string;
  notifyActivityWarnings?: boolean;
  notifyMeetings?: boolean;
  notifyChat?: boolean;
  notifyAnnouncements?: boolean;
  notifyDesktop?: boolean;
  notifyEmail?: boolean;
  updatedAt: Timestamp;
}

export interface Role {
  id: string;
  name: string;
  nameFa: string;
  priority: number;
  isSystem: boolean;
  color?: string;
  permissions: PermissionKey[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface UserPermissionOverride {
  userId: string;
  grantedPermissions: PermissionKey[];
  revokedPermissions: PermissionKey[];
  customGroupName?: string;
  updatedBy: string;
  updatedAt: Timestamp;
}

export interface Department {
  id: string;
  name: string;
  nameFa: string;
  description?: string;
  leadUserId?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ActivityReport {
  id: string;
  reportCode: string;
  userId: string;
  userName: string;
  departmentId?: string;
  dateGregorian: string;
  dateJalali?: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  endMinutes: number;
  durationMinutes: number;
  category: string;
  description: string;
  evidence?: string;
  hasTeamSpeakProof?: boolean;
  proofFileName?: string;
  status: ActivityStatus;
  reviewerId?: string;
  reviewerName?: string;
  reviewComment?: string;
  reviewedAt?: Timestamp;
  founderVerifierId?: string;
  founderVerifierName?: string;
  founderComment?: string;
  founderVerifiedAt?: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ActivitySession {
  id: string;
  userId: string;
  userName: string;
  departmentId?: string;
  dateGregorian: string;
  dateJalali: string;
  startTime: string;
  startMinutes: number;
  category: string;
  description: string;
  evidence?: string;
  startProofFileName: string;
  startProofMimeType: string;
  startProofDataUrl: string;
  status: 'OPEN' | 'COMPLETED';
  endTime?: string;
  endMinutes?: number;
  durationMinutes?: number;
  endProofFileName?: string;
  reportCode?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ActivityProof {
  reportId: string;
  userId: string;
  fileName: string;
  mimeType: string;
  imageDataUrl: string;
  createdAt: Timestamp;
}

export interface Ticket {
  id: string;
  ticketCode: string;
  userId: string;
  userName: string;
  userRankId: string;
  type: TicketType;
  title: string;
  requestedRankId?: string;
  teamspeakUsername?: string;
  discordUsername?: string;
  inGameName?: string;
  description: string;
  status: TicketStatus;
  assignedToId?: string;
  assignedToName?: string;
  resolutionNote?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TicketMessage {
  id: string;
  ticketId: string;
  senderId: string;
  senderName: string;
  senderRankName?: string;
  isStaffReply: boolean;
  content: string;
  createdAt: Timestamp;
}

export interface ActivityVerificationRecord {
  id: string;
  reportId: string;
  reportOwnerId: string;
  actorId: string;
  actorName: string;
  action: VerificationAction;
  comment?: string;
  timestamp: Timestamp;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  dedupeKey?: string;
  createdAt: Timestamp;
}

export interface ChatChannel {
  id: string;
  name: string;
  nameFa: string;
  description?: string;
  channelType: ChannelType;
  allowedRankIds: string[];
  allowedDepartmentId?: string;
  participantIds: string[];
  createdBy: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderRankName?: string;
  senderPhotoURL?: string;
  content: string;
  createdAt: Timestamp;
}

export interface Meeting {
  id: string;
  title: string;
  description?: string;
  dateGregorian: string;
  dateJalali?: string;
  timeTehran: string;
  durationMinutes: number;
  platform: string;
  meetingLink?: string;
  status: MeetingStatus;
  participantIds: string[];
  createdBy: string;
  createdByName?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MeetingParticipant {
  id: string;
  meetingId: string;
  userId: string;
  userName: string;
  rsvpStatus: RsvpStatus;
  note?: string;
  updatedAt: Timestamp;
}

export interface OfficialDocument {
  id: string;
  title: string;
  description?: string;
  docType: DocumentType;
  fileName: string;
  fileSizeBytes: number;
  mimeType: 'application/pdf';
  storageUrl?: string;
  associatedMeetingId?: string;
  allowedRankIds: string[];
  uploadedBy: string;
  uploadedByName: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  description: string;
  authorId: string;
  authorName: string;
  priority: AnnouncementPriority;
  targetAudience: AnnouncementAudience;
  targetDepartmentId?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AuditLog {
  id: string;
  actorUserId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  timestamp: Timestamp;
}

export interface SystemSettings {
  id: string;
  dailyRequiredMinutes: number;
  weeklyRequiredMinutes: number;
  timezone: string;
  requireInvitationCode: boolean;
  defaultInvitationCode?: string;
  autoReminderMinutes?: number;
  updatedBy: string;
  updatedAt: Timestamp;
}

export const HIGH_MANAGEMENT_RANK_IDS = ['founder', 'owner', 'manager', 'supervisor'] as const;
export const RANK_CATALOG_SEED_VERSION = 2;

export const DEFAULT_RANKS_SEED: Array<{
  id: string;
  name: string;
  nameFa: string;
  priority: number;
  color: string;
  permissions: PermissionKey[];
}> = [
  {
    id: 'founder',
    name: 'Caspian Founder',
    nameFa: 'Caspian Founder',
    priority: 100,
    color: '#F4C96B',
    permissions: PERMISSION_CATALOG.map((p) => p.id),
  },
  {
    id: 'owner',
    name: 'Owner',
    nameFa: 'Owner',
    priority: 95,
    color: '#F59E0B',
    permissions: [
      'account_management',
      'staff_management',
      'activity_management',
      'ticket_management',
      'meeting_management',
      'document_management',
      'internal_chat',
      'announcement_management',
      'notification_management',
      'audit_logs',
    ],
  },
  {
    id: 'manager',
    name: 'Manager',
    nameFa: 'Manager',
    priority: 90,
    color: '#38BDF8',
    permissions: [
      'account_management',
      'staff_management',
      'activity_management',
      'ticket_management',
      'meeting_management',
      'document_management',
      'internal_chat',
      'announcement_management',
      'notification_management',
      'audit_logs',
    ],
  },
  {
    id: 'supervisor',
    name: 'Supervisor',
    nameFa: 'Supervisor',
    priority: 85,
    color: '#287BFF',
    permissions: [
      'account_management',
      'staff_management',
      'activity_management',
      'ticket_management',
      'meeting_management',
      'document_management',
      'internal_chat',
      'announcement_management',
      'notification_management',
      'audit_logs',
    ],
  },
  {
    id: 'administrator',
    name: 'Administrator',
    nameFa: 'Administrator',
    priority: 78,
    color: '#818CF8',
    permissions: ['internal_chat'],
  },
  {
    id: 'moderator',
    name: 'Moderator',
    nameFa: 'Moderator',
    priority: 75,
    color: '#34D399',
    permissions: ['internal_chat'],
  },
  {
    id: 'head_admin',
    name: 'Head Admin',
    nameFa: 'Head Admin',
    priority: 70,
    color: '#A78BFA',
    permissions: ['internal_chat'],
  },
  {
    id: 'senior_admin',
    name: 'Senior Admin',
    nameFa: 'Senior Admin',
    priority: 65,
    color: '#60A5FA',
    permissions: ['internal_chat'],
  },
  {
    id: 'admin',
    name: 'Admin',
    nameFa: 'Admin',
    priority: 60,
    color: '#38BDF8',
    permissions: ['internal_chat'],
  },
  {
    id: 'trial_admin',
    name: 'Trial Admin',
    nameFa: 'Trial Admin',
    priority: 55,
    color: '#7DD3FC',
    permissions: ['internal_chat'],
  },
  {
    id: 'advanced_developer',
    name: 'Advanced Developer',
    nameFa: 'Advanced Developer',
    priority: 52,
    color: '#C084FC',
    permissions: ['internal_chat'],
  },
  {
    id: 'junior_developer',
    name: 'Junior Developer',
    nameFa: 'Junior Developer',
    priority: 48,
    color: '#E879F9',
    permissions: ['internal_chat'],
  },
  {
    id: 'faction_manager',
    name: 'Faction Manager',
    nameFa: 'Faction Manager',
    priority: 45,
    color: '#FB923C',
    permissions: ['internal_chat'],
  },
  {
    id: 'faction_advisor',
    name: 'Faction Advisor',
    nameFa: 'Faction Advisor',
    priority: 42,
    color: '#FBBF24',
    permissions: ['internal_chat'],
  },
  {
    id: 'helper_manager',
    name: 'Helper Manager',
    nameFa: 'Helper Manager',
    priority: 38,
    color: '#2DD4BF',
    permissions: ['internal_chat'],
  },
  {
    id: 'helper',
    name: 'Helper',
    nameFa: 'Helper',
    priority: 30,
    color: '#5EEAD4',
    permissions: ['internal_chat'],
  },
  {
    id: 'member',
    name: 'Member',
    nameFa: 'ممبر (بدون رنک کادر)',
    priority: 1,
    color: '#9AA4B2',
    permissions: [],
  },
];

export const DEFAULT_DEPARTMENTS_SEED = [
  { id: 'executive', name: 'Executive Board', nameFa: 'هیئت مدیره و فرماندهی', description: 'مدیریت کلان و سیاست‌گذاری کاسپین رول‌پلی' },
  { id: 'moderation', name: 'In-Game Moderation', nameFa: 'بخش نظارت درون‌بازی', description: 'پایش قوانین رول‌پلی، رسیدگی به تیکت‌ها و گزارش‌ها' },
  { id: 'support', name: 'Player Support', nameFa: 'پشتیبانی بازیکنان', description: 'راهنمایی تازه‌واردان در تیم‌اسپیک و دیسکورد' },
  { id: 'media', name: 'Media & Content', nameFa: 'تولید محتوا و رسانه', description: 'ساخت تیزر، طراحی گرافیک و پوشش رویدادها' },
  { id: 'development', name: 'Technical & DevOps', nameFa: 'فنی و توسعه سرور', description: 'توسعه اسکریپت‌ها، بهینه‌سازی و امنیت سرور' },
];

export const ACTIVITY_CATEGORIES = [
  'نظارت درون‌بازی (In-Game Duty)',
  'پاسخگویی تیکت و پشتیبانی (Support & Tickets)',
  'رسیدگی در تیم‌اسپیک (TeamSpeak Desk)',
  'تولید محتوا و رسانه (Media Production)',
  'توسعه و امور فنی (Technical Work)',
  'آموزش و مصاحبه کادر جدید (Recruitment & Training)',
  'جلسه و برنامه‌ریزی مدیریتی (Management Ops)',
];
