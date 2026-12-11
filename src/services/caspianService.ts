import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import type {
  AccountStatus,
  ActivityProof,
  ActivityReport,
  ActivitySession,
  ActivityStatus,
  Announcement,
  AnnouncementAudience,
  AnnouncementPriority,
  AuditLog,
  ChannelType,
  ChatChannel,
  Department,
  DocumentType,
  Meeting,
  MeetingParticipant,
  MeetingStatus,
  OfficialDocument,
  PermissionKey,
  Role,
  RsvpStatus,
  StaffUser,
  SystemSettings,
  Ticket,
  TicketMessage,
  TicketStatus,
  TicketType,
  UserPermissionOverride,
} from '../types/caspian';
import {
  getTehranTodayGregorian,
  intervalsOverlap,
  timeStringToMinutes,
  toJalaliDate,
} from '../utils/tehranDate';
import {
  activitySubmissionSchema,
  isSafeHttpUrl,
  sanitizeText,
  ticketReplySchema,
  ticketSchema,
} from '../utils/validation';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function writeAuditLog(params: {
  actorUserId: string;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
}): Promise<void> {
  const id = makeId('aud');
  try {
    await setDoc(doc(db, 'audit_logs', id), {
      id,
      actorUserId: params.actorUserId,
      actorName: sanitizeText(params.actorName, 100),
      action: sanitizeText(params.action, 80),
      targetType: sanitizeText(params.targetType, 64),
      targetId: sanitizeText(params.targetId, 128),
      details: sanitizeText(params.details, 600),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `audit_logs/${id}`);
  }
}

const EMAIL_API_BASE_URL = (import.meta.env.VITE_EMAIL_API_BASE_URL || '').replace(/\\/+$/, '');

function emailApiUrl(endpoint: 'send-email' | 'email-status'): string {
  return EMAIL_API_BASE_URL
    ? `${EMAIL_API_BASE_URL}/${endpoint}`
    : `/api/notifications/${endpoint}`;
}

export async function dispatchNotificationEmails(params: {
  recipients: Array<{ uid: string; name?: string }>;
  title: string;
  message: string;
  category: string;
}): Promise<{ configured: boolean; sentCount: number; provider?: string; lastError?: string }> {
  if (params.recipients.length === 0) {
    return { configured: true, sentCount: 0 };
  }
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return { configured: false, sentCount: 0 };

    const res = await fetch(emailApiUrl('send-email'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        recipients: params.recipients.slice(0, 50),
        title: sanitizeText(params.title, 140),
        message: sanitizeText(params.message, 600),
        category: sanitizeText(params.category, 48),
      }),
    });
    if (!res.ok) return { configured: false, sentCount: 0 };
    return (await res.json()) as {
      configured: boolean;
      sentCount: number;
      provider?: string;
      lastError?: string;
    };
  } catch {
    return { configured: false, sentCount: 0 };
  }
}

export async function fetchEmailNotificationStatus(): Promise<{
  configured: boolean;
  provider: 'smtp' | 'resend' | 'none';
}> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return { configured: false, provider: 'none' };
    const res = await fetch(emailApiUrl('email-status'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return { configured: false, provider: 'none' };
    return (await res.json()) as { configured: boolean; provider: 'smtp' | 'resend' | 'none' };
  } catch {
    return { configured: false, provider: 'none' };
  }
}

export async function createNotification(params: {
  id?: string;
  userId: string;
  recipientName?: string;
  type: string;
  title: string;
  message: string;
  category: string;
  dedupeKey?: string;
  sendEmail?: boolean;
}): Promise<void> {
  const id = params.id ?? makeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: params.userId,
      type: sanitizeText(params.type, 48),
      title: sanitizeText(params.title, 140),
      message: sanitizeText(params.message, 600),
      category: sanitizeText(params.category, 48),
      isRead: false,
      ...(params.dedupeKey ? { dedupeKey: sanitizeText(params.dedupeKey, 128) } : {}),
      createdAt: serverTimestamp(),
    });
    if (params.sendEmail !== false) {
      void dispatchNotificationEmails({
        recipients: [{ uid: params.userId, name: params.recipientName || 'همکار گرامی' }],
        title: params.title,
        message: params.message,
        category: params.category,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notifications/${id}`);
  }
}

// =============================================================================
// Staff Management & Approvals
// =============================================================================

export async function updateStaffAccount(params: {
  targetUser: StaffUser;
  actor: StaffUser;
  updates: {
    status?: AccountStatus;
    rankId?: string;
    departmentId?: string;
    firstName?: string;
    lastName?: string;
    teamspeakUsername?: string;
    discordUsername?: string;
  };
}): Promise<void> {
  const { targetUser, actor, updates } = params;
  const targetRef = doc(db, 'users', targetUser.uid);

  const payload: Record<string, unknown> = {
    firstName: sanitizeText(updates.firstName ?? targetUser.firstName, 64),
    lastName: sanitizeText(updates.lastName ?? targetUser.lastName, 64),
    teamspeakUsername: sanitizeText(updates.teamspeakUsername ?? targetUser.teamspeakUsername ?? '', 64),
    discordUsername: sanitizeText(updates.discordUsername ?? targetUser.discordUsername ?? '', 64),
    rankId: updates.rankId ?? targetUser.rankId,
    departmentId: updates.departmentId ?? targetUser.departmentId ?? 'support',
    status: updates.status ?? targetUser.status,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(targetRef, payload);

    const actorName = `${actor.firstName} ${actor.lastName}`;
    if (updates.status && updates.status !== targetUser.status) {
      const actionMap: Record<AccountStatus, { action: string; title: string; msg: string }> = {
        APPROVED: {
          action: 'ACCOUNT_APPROVED',
          title: 'حساب کاربری شما تأیید شد',
          msg: 'حساب کاربری شما توسط مدیریت کاسپین تأیید شد و اکنون دسترسی کامل به سامانه دارید.',
        },
        REJECTED: {
          action: 'ACCOUNT_REJECTED',
          title: 'درخواست عضویت رد شد',
          msg: 'درخواست ثبت‌نام شما توسط مدیریت رد شد. در صورت نیاز با مدیریت تماس بگیرید.',
        },
        SUSPENDED: {
          action: 'ACCOUNT_SUSPENDED',
          title: 'حساب کاربری تعلیق شد',
          msg: 'دسترسی حساب کاربری شما موقتاً توسط مدیریت تعلیق گردید.',
        },
        PENDING: {
          action: 'ACCOUNT_PENDING',
          title: 'وضعیت حساب در انتظار بررسی',
          msg: 'حساب شما به وضعیت در انتظار بررسی بازگردانده شد.',
        },
      };
      const meta = actionMap[updates.status];
      await writeAuditLog({
        actorUserId: actor.uid,
        actorName,
        action: meta.action,
        targetType: 'users',
        targetId: targetUser.uid,
        details: `تغییر وضعیت ${targetUser.username} از ${targetUser.status} به ${updates.status}`,
      });
      await createNotification({
        userId: targetUser.uid,
        type: meta.action,
        title: meta.title,
        message: meta.msg,
        category: 'account',
      });
    }

    if (updates.rankId && updates.rankId !== targetUser.rankId) {
      await writeAuditLog({
        actorUserId: actor.uid,
        actorName,
        action: 'RANK_CHANGED',
        targetType: 'users',
        targetId: targetUser.uid,
        details: `تغییر رنک ${targetUser.username} از ${targetUser.rankId} به ${updates.rankId}`,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function updateOwnProfile(params: {
  user: StaffUser;
  firstName: string;
  lastName: string;
  teamspeakUsername: string;
  discordUsername: string;
  photoURL?: string;
}): Promise<void> {
  const { user, firstName, lastName, teamspeakUsername, discordUsername, photoURL } = params;
  if (photoURL && !isSafeHttpUrl(photoURL) && !photoURL.startsWith('/src/assets/')) {
    throw new Error('آدرس تصویر پروفایل معتبر نیست.');
  }
  try {
    await updateDoc(doc(db, 'users', user.uid), {
      firstName: sanitizeText(firstName, 64),
      lastName: sanitizeText(lastName, 64),
      teamspeakUsername: sanitizeText(teamspeakUsername, 64),
      discordUsername: sanitizeText(discordUsername, 64),
      ...(photoURL !== undefined ? { photoURL: sanitizeText(photoURL, 512) } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function updateNotificationPreferences(params: {
  uid: string;
  notifyActivityWarnings: boolean;
  notifyMeetings: boolean;
  notifyChat: boolean;
  notifyAnnouncements: boolean;
  notifyDesktop: boolean;
  notifyEmail: boolean;
}): Promise<void> {
  try {
    await setDoc(
      doc(db, 'users', params.uid, 'private', 'info'),
      {
        uid: params.uid,
        notifyActivityWarnings: params.notifyActivityWarnings,
        notifyMeetings: params.notifyMeetings,
        notifyChat: params.notifyChat,
        notifyAnnouncements: params.notifyAnnouncements,
        notifyDesktop: params.notifyDesktop,
        notifyEmail: params.notifyEmail,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.uid}/private/info`);
  }
}

// =============================================================================
// Ranks, Permissions & Departments
// =============================================================================

export async function saveRole(params: {
  actor: StaffUser;
  role: {
    id: string;
    name: string;
    nameFa: string;
    priority: number;
    color: string;
    permissions: PermissionKey[];
    isSystem: boolean;
  };
  isNew: boolean;
}): Promise<void> {
  const { actor, role, isNew } = params;
  const cleanId = role.id.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const refDoc = doc(db, 'roles', cleanId);
  try {
    if (isNew) {
      await setDoc(refDoc, {
        id: cleanId,
        name: sanitizeText(role.name, 64),
        nameFa: sanitizeText(role.nameFa, 64),
        priority: role.priority,
        isSystem: false,
        color: sanitizeText(role.color, 24),
        permissions: role.permissions.slice(0, 30),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(refDoc, {
        name: sanitizeText(role.name, 64),
        nameFa: sanitizeText(role.nameFa, 64),
        priority: role.priority,
        color: sanitizeText(role.color, 24),
        permissions: role.permissions.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog({
      actorUserId: actor.uid,
      actorName: `${actor.firstName} ${actor.lastName}`,
      action: isNew ? 'RANK_CREATED' : 'PERMISSION_CHANGED',
      targetType: 'roles',
      targetId: cleanId,
      details: `${isNew ? 'ایجاد' : 'بروزرسانی'} رنک ${role.nameFa} با ${role.permissions.length} دسترسی`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `roles/${cleanId}`);
  }
}

export async function deleteCustomRole(actor: StaffUser, role: Role): Promise<void> {
  if (role.isSystem) throw new Error('رنک‌های پایه سیستم قابل حذف نیستند.');
  try {
    await deleteDoc(doc(db, 'roles', role.id));
    await writeAuditLog({
      actorUserId: actor.uid,
      actorName: `${actor.firstName} ${actor.lastName}`,
      action: 'RANK_DELETED',
      targetType: 'roles',
      targetId: role.id,
      details: `حذف رنک سفارشی ${role.nameFa}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `roles/${role.id}`);
  }
}

export async function saveUserPermissionOverride(params: {
  actor: StaffUser;
  targetUserId: string;
  targetUserName: string;
  grantedPermissions: PermissionKey[];
  revokedPermissions: PermissionKey[];
  customGroupName?: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'user_permissions', params.targetUserId), {
      userId: params.targetUserId,
      grantedPermissions: params.grantedPermissions.slice(0, 30),
      revokedPermissions: params.revokedPermissions.slice(0, 30),
      customGroupName: sanitizeText(params.customGroupName || '', 64),
      updatedBy: params.actor.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUserId: params.actor.uid,
      actorName: `${params.actor.firstName} ${params.actor.lastName}`,
      action: 'USER_PERMISSIONS_UPDATED',
      targetType: 'user_permissions',
      targetId: params.targetUserId,
      details: `تخصیص دسترسی فردی به ${params.targetUserName} (اعطاشده: ${params.grantedPermissions.length}، سلب‌شده: ${params.revokedPermissions.length})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `user_permissions/${params.targetUserId}`);
  }
}

export async function saveDepartment(params: {
  actor: StaffUser;
  department: { id: string; name: string; nameFa: string; description: string; leadUserId?: string };
  isNew: boolean;
}): Promise<void> {
  const cleanId = params.department.id.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  const deptRef = doc(db, 'departments', cleanId);
  try {
    if (params.isNew) {
      await setDoc(deptRef, {
        id: cleanId,
        name: sanitizeText(params.department.name, 64),
        nameFa: sanitizeText(params.department.nameFa, 64),
        description: sanitizeText(params.department.description, 300),
        leadUserId: params.department.leadUserId || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(deptRef, {
        name: sanitizeText(params.department.name, 64),
        nameFa: sanitizeText(params.department.nameFa, 64),
        description: sanitizeText(params.department.description, 300),
        leadUserId: params.department.leadUserId || '',
        updatedAt: serverTimestamp(),
      });
    }
    await writeAuditLog({
      actorUserId: params.actor.uid,
      actorName: `${params.actor.firstName} ${params.actor.lastName}`,
      action: params.isNew ? 'DEPARTMENT_CREATED' : 'DEPARTMENT_UPDATED',
      targetType: 'departments',
      targetId: cleanId,
      details: `${params.isNew ? 'ایجاد' : 'ویرایش'} دپارتمان ${params.department.nameFa}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `departments/${cleanId}`);
  }
}

export async function deleteDepartment(actor: StaffUser, dept: Department): Promise<void> {
  try {
    await deleteDoc(doc(db, 'departments', dept.id));
    await writeAuditLog({
      actorUserId: actor.uid,
      actorName: `${actor.firstName} ${actor.lastName}`,
      action: 'DEPARTMENT_DELETED',
      targetType: 'departments',
      targetId: dept.id,
      details: `حذف دپارتمان ${dept.nameFa}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `departments/${dept.id}`);
  }
}

// =============================================================================
// Activity Tracking & Verification
// =============================================================================

export async function startActivitySession(params: {
  user: StaffUser;
  dateGregorian: string;
  startTime: string;
  category: string;
  description: string;
  evidence?: string;
  proof: { fileName: string; mimeType: string; imageDataUrl: string };
}): Promise<string> {
  if (params.user.rankId === 'member') throw new Error('برای ثبت فعالیت باید رنک کادر داشته باشید.');
  const startMinutes = timeStringToMinutes(params.startTime);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(params.dateGregorian) || startMinutes < 0 || startMinutes >= 1440) {
    throw new Error('تاریخ یا ساعت آنلاین شدن معتبر نیست.');
  }
  if (!params.proof?.imageDataUrl || params.proof.imageDataUrl.length > 700000) {
    throw new Error('تصویر مدرک آنلاین شدن نامعتبر یا بیش از حد بزرگ است.');
  }
  if (sanitizeText(params.description, 1500).length < 5) throw new Error('توضیحات آنلاین شدن باید حداقل ۵ حرف باشد.');

  const openQuery = query(
    collection(db, 'activity_sessions'),
    where('userId', '==', params.user.uid),
    where('status', '==', 'OPEN'),
    limit(2),
  );
  const openSnap = await getDocs(openQuery);
  if (!openSnap.empty) throw new Error('برای شما یک جلسه آنلاین باز وجود دارد. ابتدا آفلاین شدن همان جلسه را ثبت کنید.');

  const id = makeId('session');
  const userName = sanitizeText(`${params.user.firstName} ${params.user.lastName}`, 100);
  const now = serverTimestamp();
  try {
    await setDoc(doc(db, 'activity_sessions', id), {
      id,
      userId: params.user.uid,
      userName,
      departmentId: params.user.departmentId || 'support',
      dateGregorian: params.dateGregorian,
      dateJalali: toJalaliDate(params.dateGregorian),
      startTime: params.startTime,
      startMinutes,
      category: sanitizeText(params.category, 64),
      description: sanitizeText(params.description, 1500),
      evidence: sanitizeText(params.evidence || '', 600),
      startProofFileName: sanitizeText(params.proof.fileName, 180),
      startProofMimeType: sanitizeText(params.proof.mimeType || 'image/jpeg', 64),
      startProofDataUrl: params.proof.imageDataUrl,
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
    });
    await writeAuditLog({
      actorUserId: params.user.uid,
      actorName: userName,
      action: 'ACTIVITY_ONLINE_STARTED',
      targetType: 'activity_sessions',
      targetId: id,
      details: `ثبت آنلاین شدن در ${params.dateGregorian} ساعت ${params.startTime}`,
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activity_sessions/${id}`);
  }
}

export async function endActivitySession(params: {
  user: StaffUser;
  dateGregorian: string;
  endTime: string;
  category: string;
  description: string;
  evidence?: string;
  proof: { fileName: string; mimeType: string; imageDataUrl: string };
}): Promise<string> {
  if (params.user.rankId === 'member') throw new Error('برای ثبت فعالیت باید رنک کادر داشته باشید.');
  const endMinutes = timeStringToMinutes(params.endTime);
  if (endMinutes < 0 || endMinutes >= 1440) throw new Error('ساعت آفلاین شدن معتبر نیست.');

  const openQuery = query(
    collection(db, 'activity_sessions'),
    where('userId', '==', params.user.uid),
    where('status', '==', 'OPEN'),
    limit(2),
  );
  const openSnap = await getDocs(openQuery);
  if (openSnap.size !== 1) throw new Error('جلسه آنلاین بازی برای بستن پیدا نشد. ابتدا ثبت آنلاین شدن را انجام دهید.');
  const session = openSnap.docs[0].data() as ActivitySession;
  if (session.dateGregorian !== params.dateGregorian) throw new Error('تاریخ آفلاین باید با تاریخ ثبت آنلاین شدن یکسان باشد.');
  if (endMinutes <= session.startMinutes) throw new Error('ساعت آفلاین شدن باید بعد از ساعت آنلاین شدن باشد.');
  if (endMinutes - session.startMinutes < 5) throw new Error('حداقل مدت یک جلسه فعالیت ۵ دقیقه است.');

  const reportCode = await submitActivityReport({
    user: params.user,
    dateGregorian: session.dateGregorian,
    startTime: session.startTime,
    endTime: params.endTime,
    category: params.category || session.category,
    description: params.description || session.description,
    evidence: params.evidence || session.evidence || '',
    proof: params.proof,
    sessionId: session.id,
    sessionStartMinutes: session.startMinutes,
  });
  return reportCode;
}

export async function submitActivityReport(params: {
  user: StaffUser;
  dateGregorian: string;
  startTime: string;
  endTime: string;
  category: string;
  description: string;
  evidence?: string;
  proof: {
    fileName: string;
    mimeType: string;
    imageDataUrl: string;
  };
  sessionId?: string;
  sessionStartMinutes?: number;
}): Promise<string> {
  if (params.user.rankId === 'member') {
    throw new Error('حساب شما هنوز دارای رنک کادر نیست. ابتدا از بخش تیکت درخواست ثبت رنک بدهید.');
  }

  const parsed = activitySubmissionSchema.safeParse({
    dateGregorian: params.dateGregorian,
    startTime: params.startTime,
    endTime: params.endTime,
    category: params.category,
    description: params.description,
    evidence: params.evidence ?? '',
    proofFileName: params.proof?.fileName ?? '',
    imageDataUrl: params.proof?.imageDataUrl ?? '',
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'اطلاعات گزارش فعالیت نامعتبر است.');
  }

  const startMinutes = timeStringToMinutes(params.startTime);
  const endMinutes = timeStringToMinutes(params.endTime);
  if (startMinutes < 0 || endMinutes < 0 || endMinutes <= startMinutes) {
    throw new Error('ساعت پایان باید بزرگ‌تر از ساعت شروع باشد.');
  }
  const durationMinutes = endMinutes - startMinutes;
  if (durationMinutes < 5) {
    throw new Error('حداقل مدت زمان ثبت فعالیت ۵ دقیقه است.');
  }

  // Prevent overlapping activity submissions for the same user on the same date
  try {
    const existingQ = query(
      collection(db, 'activity_reports'),
      where('userId', '==', params.user.uid),
      where('dateGregorian', '==', params.dateGregorian),
      limit(50),
    );
    const existingSnap = await getDocs(existingQ);
    for (const d of existingSnap.docs) {
      const r = d.data() as ActivityReport;
      if (r.status === 'REJECTED') continue;
      if (intervalsOverlap(startMinutes, endMinutes, r.startMinutes, r.endMinutes)) {
        throw new Error(
          `تداخل زمانی با گزارش ${r.reportCode} (${r.startTime} تا ${r.endTime}) در همین تاریخ وجود دارد.`,
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('تداخل زمانی')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.LIST, 'activity_reports');
  }

  const id = makeId('act');
  const reportCode = `ACT-${Date.now().toString().slice(-6)}`;
  const userName = `${params.user.firstName} ${params.user.lastName}`;
  const dateJalali = toJalaliDate(params.dateGregorian);
  const cleanProofFileName = sanitizeText(params.proof.fileName, 180);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'activity_reports', id), {
      id,
      reportCode,
      userId: params.user.uid,
      userName: sanitizeText(userName, 100),
      departmentId: params.user.departmentId || 'support',
      dateGregorian: params.dateGregorian,
      dateJalali,
      startTime: params.startTime,
      endTime: params.endTime,
      startMinutes,
      endMinutes,
      durationMinutes,
      category: sanitizeText(params.category, 64),
      description: sanitizeText(params.description, 1500),
      evidence: sanitizeText(params.evidence || '', 600),
      hasTeamSpeakProof: true,
      proofFileName: cleanProofFileName,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    });

    if (params.sessionId) {
      const sessionEndMinutes = timeStringToMinutes(params.endTime);
      const sessionStartMinutes = params.sessionStartMinutes ?? startMinutes;
      if (sessionEndMinutes <= sessionStartMinutes) {
        throw new Error('ساعت پایان باید بعد از ساعت آنلاین شدن باشد.');
      }
      batch.update(doc(db, 'activity_sessions', params.sessionId), {
        status: 'COMPLETED',
        endTime: params.endTime,
        endMinutes: sessionEndMinutes,
        durationMinutes: sessionEndMinutes - sessionStartMinutes,
        endProofFileName: cleanProofFileName,
        reportCode,
        updatedAt: now,
      });
    }

    batch.set(doc(db, 'activity_proofs', id), {
      reportId: id,
      userId: params.user.uid,
      fileName: cleanProofFileName,
      mimeType: sanitizeText(params.proof.mimeType || 'image/jpeg', 64),
      imageDataUrl: params.proof.imageDataUrl,
      createdAt: now,
    });

    const verId = makeId('ver');
    batch.set(doc(db, 'activity_verifications', verId), {
      id: verId,
      reportId: id,
      reportOwnerId: params.user.uid,
      actorId: params.user.uid,
      actorName: sanitizeText(userName, 100),
      action: 'SUBMITTED',
      comment: `ثبت گزارش فعالیت همراه با مدرک TeamSpeak (${cleanProofFileName})`,
      timestamp: now,
    });

    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUserId: params.user.uid,
      actorName: sanitizeText(userName, 100),
      action: 'ACTIVITY_SUBMITTED',
      targetType: 'activity_reports',
      targetId: id,
      details: `ثبت گزارش ${reportCode} به مدت ${durationMinutes} دقیقه در تاریخ ${dateJalali} با مدرک TeamSpeak`,
      timestamp: now,
    });

    await batch.commit();
    return reportCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activity_reports/${id}`);
  }
}

export async function fetchActivityProof(reportId: string): Promise<ActivityProof | null> {
  try {
    const snap = await getDoc(doc(db, 'activity_proofs', reportId));
    return snap.exists() ? (snap.data() as ActivityProof) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `activity_proofs/${reportId}`);
  }
}

export async function reviewActivityReport(params: {
  report: ActivityReport;
  actor: StaffUser;
  newStatus: ActivityStatus;
  comment: string;
}): Promise<void> {
  const { report, actor, newStatus, comment } = params;

  if (report.userId === actor.uid && ['APPROVED', 'REJECTED', 'VERIFIED_BY_FOUNDER'].includes(newStatus)) {
    throw new Error('شما مجاز به تأیید یا رد گزارش فعالیت خود نیستید.');
  }

  const actorName = `${actor.firstName} ${actor.lastName}`;
  const wasCounted = report.status === 'APPROVED' || report.status === 'VERIFIED_BY_FOUNDER';
  const willBeCounted = newStatus === 'APPROVED' || newStatus === 'VERIFIED_BY_FOUNDER';

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    const reportRef = doc(db, 'activity_reports', report.id);

    if (newStatus === 'VERIFIED_BY_FOUNDER') {
      batch.update(reportRef, {
        status: 'VERIFIED_BY_FOUNDER',
        founderVerifierId: actor.uid,
        founderVerifierName: sanitizeText(actorName, 100),
        founderComment: sanitizeText(comment, 500),
        founderVerifiedAt: now,
        updatedAt: now,
      });
    } else {
      batch.update(reportRef, {
        status: newStatus,
        reviewerId: actor.uid,
        reviewerName: sanitizeText(actorName, 100),
        reviewComment: sanitizeText(comment, 500),
        reviewedAt: now,
        updatedAt: now,
      });
    }

    if (!wasCounted && willBeCounted) {
      batch.update(doc(db, 'users', report.userId), {
        totalApprovedMinutes: increment(report.durationMinutes),
        updatedAt: now,
      });
    } else if (wasCounted && !willBeCounted) {
      batch.update(doc(db, 'users', report.userId), {
        totalApprovedMinutes: increment(-report.durationMinutes),
        updatedAt: now,
      });
    }

    const verId = makeId('ver');
    batch.set(doc(db, 'activity_verifications', verId), {
      id: verId,
      reportId: report.id,
      reportOwnerId: report.userId,
      actorId: actor.uid,
      actorName: sanitizeText(actorName, 100),
      action: newStatus,
      comment: sanitizeText(comment || `تغییر وضعیت به ${newStatus}`, 500),
      timestamp: now,
    });

    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUserId: actor.uid,
      actorName: sanitizeText(actorName, 100),
      action:
        newStatus === 'VERIFIED_BY_FOUNDER'
          ? 'FOUNDER_VERIFICATION'
          : newStatus === 'APPROVED'
            ? 'ACTIVITY_APPROVED'
            : newStatus === 'REJECTED'
              ? 'ACTIVITY_REJECTED'
              : 'ACTIVITY_REVIEWED',
      targetType: 'activity_reports',
      targetId: report.id,
      details: `گزارش ${report.reportCode} به وضعیت ${newStatus} تغییر یافت`,
      timestamp: now,
    });

    const dateLabel = report.dateJalali || report.dateGregorian;
    let notifTitle = 'بروزرسانی وضعیت گزارش فعالیت';
    let notifMessage = `گزارش ${report.reportCode} (${dateLabel}) بررسی شد.`;

    if (newStatus === 'VERIFIED_BY_FOUNDER' || newStatus === 'APPROVED') {
      notifTitle = 'تأیید فعالیت توسط آقای بهرامیان';
      notifMessage = `توسط آقای بهرامیان فعالیت شما (${report.reportCode} - ${dateLabel}) تایید شد.${comment ? ` یادداشت: ${comment}` : ''}`;
    } else if (newStatus === 'REJECTED') {
      notifTitle = 'رد گزارش فعالیت توسط آقای بهرامیان';
      notifMessage = `آقای بهرامیان گزارش شما (${report.reportCode} - ${dateLabel}) را رد کرد.${comment ? ` علت: ${comment}` : ' علت: مشکل یا عدم صحت گزارش.'}`;
    } else if (newStatus === 'UNDER_REVIEW') {
      notifTitle = 'گزارش فعالیت در حال بررسی';
      notifMessage = `گزارش ${report.reportCode} (${dateLabel}) در وضعیت بررسی قرار گرفت.`;
    }

    const ntfId = makeId('ntf');
    batch.set(doc(db, 'notifications', ntfId), {
      id: ntfId,
      userId: report.userId,
      type: `ACTIVITY_${newStatus}`,
      title: notifTitle,
      message: notifMessage,
      category: 'activity',
      isRead: false,
      createdAt: now,
    });

    await batch.commit();

    void dispatchNotificationEmails({
      recipients: [{ uid: report.userId, name: report.userName }],
      title: notifTitle,
      message: notifMessage,
      category: 'activity',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `activity_reports/${report.id}`);
  }
}

export async function runPersonalActivityMonitoring(params: {
  user: StaffUser;
  reports: ActivityReport[];
  dailyRequiredMinutes: number;
}): Promise<void> {
  const todayGregorian = getTehranTodayGregorian();
  const todayApproved = params.reports
    .filter(
      (r) =>
        r.userId === params.user.uid &&
        r.dateGregorian === todayGregorian &&
        (r.status === 'APPROVED' || r.status === 'VERIFIED_BY_FOUNDER'),
    )
    .reduce((sum, r) => sum + r.durationMinutes, 0);

  if (todayApproved >= params.dailyRequiredMinutes) return;

  const dedupeId = `warn_${params.user.uid}_${todayGregorian}`;
  try {
    const existingWarn = await getDoc(doc(db, 'notifications', dedupeId));
    if (existingWarn.exists()) return;

    const requiredHours = (params.dailyRequiredMinutes / 60).toFixed(1).replace(/\.0$/, '');
    await createNotification({
      id: dedupeId,
      userId: params.user.uid,
      type: 'ACTIVITY_WARNING',
      title: 'هشدار فعالیت کاسپین',
      message: `شما امروز هنوز حداقل ${requiredHours} ساعت فعالیت موردنیاز خود را تکمیل نکرده‌اید.`,
      category: 'activity',
      dedupeKey: dedupeId,
    });
  } catch {
    // Non-blocking background check
  }
}

// =============================================================================
// Internal Chat
// =============================================================================

export async function saveChatChannel(params: {
  actor: StaffUser;
  channel: {
    id: string;
    name: string;
    nameFa: string;
    description: string;
    channelType: ChannelType;
    allowedRankIds: string[];
    allowedDepartmentId?: string;
    participantIds?: string[];
  };
  isNew: boolean;
}): Promise<void> {
  const cleanId = params.channel.id.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  try {
    if (params.isNew) {
      await setDoc(doc(db, 'chat_channels', cleanId), {
        id: cleanId,
        name: sanitizeText(params.channel.name, 80),
        nameFa: sanitizeText(params.channel.nameFa, 80),
        description: sanitizeText(params.channel.description, 240),
        channelType: params.channel.channelType,
        allowedRankIds: params.channel.allowedRankIds.slice(0, 20),
        ...(params.channel.allowedDepartmentId ? { allowedDepartmentId: params.channel.allowedDepartmentId } : {}),
        participantIds: (params.channel.participantIds ?? []).slice(0, 50),
        createdBy: params.actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'chat_channels', cleanId), {
        name: sanitizeText(params.channel.name, 80),
        nameFa: sanitizeText(params.channel.nameFa, 80),
        description: sanitizeText(params.channel.description, 240),
        channelType: params.channel.channelType,
        allowedRankIds: params.channel.allowedRankIds.slice(0, 20),
        ...(params.channel.allowedDepartmentId ? { allowedDepartmentId: params.channel.allowedDepartmentId } : {}),
        participantIds: (params.channel.participantIds ?? []).slice(0, 50),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `chat_channels/${cleanId}`);
  }
}

export async function deleteChatChannel(channelId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'chat_channels', channelId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `chat_channels/${channelId}`);
  }
}

export async function sendChatMessage(params: {
  channel: ChatChannel;
  sender: StaffUser;
  senderRankName: string;
  content: string;
}): Promise<void> {
  const trimmed = sanitizeText(params.content, 2000);
  if (!trimmed) return;
  const id = makeId('msg');
  try {
    await setDoc(doc(db, 'chat_messages', id), {
      id,
      channelId: params.channel.id,
      senderId: params.sender.uid,
      senderName: sanitizeText(`${params.sender.firstName} ${params.sender.lastName}`, 100),
      senderRankName: sanitizeText(params.senderRankName, 64),
      senderPhotoURL: sanitizeText(params.sender.photoURL || '', 512),
      content: trimmed,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `chat_messages/${id}`);
  }
}

// =============================================================================
// Meetings & RSVP
// =============================================================================

export async function saveMeeting(params: {
  actor: StaffUser;
  meeting: {
    id?: string;
    title: string;
    description: string;
    dateGregorian: string;
    timeTehran: string;
    durationMinutes: number;
    platform: string;
    meetingLink?: string;
    status: MeetingStatus;
    participantIds: string[];
  };
  allUsers: StaffUser[];
  isNew: boolean;
}): Promise<string> {
  const { actor, meeting, allUsers, isNew } = params;
  const id = meeting.id || makeId('mtg');
  const actorName = `${actor.firstName} ${actor.lastName}`;
  const dateJalali = toJalaliDate(meeting.dateGregorian);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    if (isNew) {
      batch.set(doc(db, 'meetings', id), {
        id,
        title: sanitizeText(meeting.title, 140),
        description: sanitizeText(meeting.description, 1000),
        dateGregorian: meeting.dateGregorian,
        dateJalali,
        timeTehran: meeting.timeTehran,
        durationMinutes: meeting.durationMinutes,
        platform: sanitizeText(meeting.platform, 64),
        meetingLink: sanitizeText(meeting.meetingLink || '', 300),
        status: meeting.status,
        participantIds: meeting.participantIds.slice(0, 100),
        createdBy: actor.uid,
        createdByName: sanitizeText(actorName, 100),
        createdAt: now,
        updatedAt: now,
      });

      for (const uid of meeting.participantIds.slice(0, 50)) {
        const u = allUsers.find((item) => item.uid === uid);
        const rsvpId = `${id}_${uid}`;
        batch.set(doc(db, 'meeting_participants', rsvpId), {
          id: rsvpId,
          meetingId: id,
          userId: uid,
          userName: u ? sanitizeText(`${u.firstName} ${u.lastName}`, 100) : 'عضو کادر',
          rsvpStatus: 'PENDING',
          updatedAt: now,
        });

        const ntfId = makeId('ntf');
        batch.set(doc(db, 'notifications', ntfId), {
          id: ntfId,
          userId: uid,
          type: 'NEW_MEETING',
          title: 'CASPIAN OFFICIAL MEETING',
          message: `یک جلسه جدید برای تیم کاسپین برنامه‌ریزی شده است (${meeting.title} - ${dateJalali} ساعت ${meeting.timeTehran}). لطفاً وارد سامانه شوید و جزئیات جلسه را بررسی کنید.`,
          category: 'meeting',
          isRead: false,
          createdAt: now,
        });
      }

      const audId = makeId('aud');
      batch.set(doc(db, 'audit_logs', audId), {
        id: audId,
        actorUserId: actor.uid,
        actorName: sanitizeText(actorName, 100),
        action: 'MEETING_CREATED',
        targetType: 'meetings',
        targetId: id,
        details: `ایجاد جلسه «${meeting.title}» برای تاریخ ${dateJalali} ساعت ${meeting.timeTehran}`,
        timestamp: now,
      });

      const emailRecipients = meeting.participantIds.slice(0, 50).map((uid) => {
        const u = allUsers.find((item) => item.uid === uid);
        return { uid, name: u ? `${u.firstName} ${u.lastName}` : 'عضو کادر' };
      });
      void dispatchNotificationEmails({
        recipients: emailRecipients,
        title: 'CASPIAN OFFICIAL MEETING',
        message: `یک جلسه جدید برای تیم کاسپین برنامه‌ریزی شده است (${meeting.title} - ${dateJalali} ساعت ${meeting.timeTehran}). لطفاً وارد سامانه شوید و جزئیات جلسه را بررسی کنید.`,
        category: 'meeting',
      });
    } else {
      batch.update(doc(db, 'meetings', id), {
        title: sanitizeText(meeting.title, 140),
        description: sanitizeText(meeting.description, 1000),
        dateGregorian: meeting.dateGregorian,
        dateJalali,
        timeTehran: meeting.timeTehran,
        durationMinutes: meeting.durationMinutes,
        platform: sanitizeText(meeting.platform, 64),
        meetingLink: sanitizeText(meeting.meetingLink || '', 300),
        status: meeting.status,
        participantIds: meeting.participantIds.slice(0, 100),
        updatedAt: now,
      });
    }

    await batch.commit();
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `meetings/${id}`);
  }
}

export async function deleteMeeting(actor: StaffUser, meeting: Meeting): Promise<void> {
  try {
    await deleteDoc(doc(db, 'meetings', meeting.id));
    await writeAuditLog({
      actorUserId: actor.uid,
      actorName: `${actor.firstName} ${actor.lastName}`,
      action: 'MEETING_DELETED',
      targetType: 'meetings',
      targetId: meeting.id,
      details: `حذف جلسه «${meeting.title}»`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `meetings/${meeting.id}`);
  }
}

export async function respondToMeetingRsvp(params: {
  meetingId: string;
  user: StaffUser;
  rsvpStatus: RsvpStatus;
  note?: string;
}): Promise<void> {
  const rsvpId = `${params.meetingId}_${params.user.uid}`;
  const refDoc = doc(db, 'meeting_participants', rsvpId);
  try {
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      await updateDoc(refDoc, {
        rsvpStatus: params.rsvpStatus,
        note: sanitizeText(params.note || '', 240),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        id: rsvpId,
        meetingId: params.meetingId,
        userId: params.user.uid,
        userName: sanitizeText(`${params.user.firstName} ${params.user.lastName}`, 100),
        rsvpStatus: params.rsvpStatus,
        note: sanitizeText(params.note || '', 240),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `meeting_participants/${rsvpId}`);
  }
}

// =============================================================================
// Documents (PDF Management)
// =============================================================================

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('خطا در خواندن فایل PDF'));
    reader.readAsDataURL(file);
  });
}

export async function uploadOfficialDocument(params: {
  actor: StaffUser;
  title: string;
  description: string;
  docType: DocumentType;
  associatedMeetingId?: string;
  allowedRankIds: string[];
  file: File;
}): Promise<void> {
  const { actor, file } = params;
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('فقط فایل‌های با فرمت PDF مجاز هستند.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('حداکثر حجم مجاز برای فایل PDF ده مگابایت است.');
  }

  const id = makeId('doc');
  const actorName = `${actor.firstName} ${actor.lastName}`;
  let storageUrl = '';
  let storedInBlob = false;

  if (file.size <= 620 * 1024) {
    const base64Data = await fileToBase64(file);
    try {
      await setDoc(doc(db, 'document_blobs', id), {
        documentId: id,
        base64Data,
        uploadedBy: actor.uid,
        createdAt: serverTimestamp(),
      });
      storedInBlob = true;
    } catch {
      storedInBlob = false;
    }
  }

  if (!storedInBlob) {
    const storageRef = ref(storage, `caspian_documents/${id}.pdf`);
    await uploadBytes(storageRef, file, { contentType: 'application/pdf' });
    storageUrl = await getDownloadURL(storageRef);
  }

  try {
    await setDoc(doc(db, 'documents', id), {
      id,
      title: sanitizeText(params.title, 140),
      description: sanitizeText(params.description, 800),
      docType: params.docType,
      fileName: sanitizeText(file.name, 180),
      fileSizeBytes: file.size,
      mimeType: 'application/pdf',
      ...(storageUrl ? { storageUrl } : {}),
      ...(params.associatedMeetingId ? { associatedMeetingId: params.associatedMeetingId } : {}),
      allowedRankIds: params.allowedRankIds.slice(0, 20),
      uploadedBy: actor.uid,
      uploadedByName: sanitizeText(actorName, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await writeAuditLog({
      actorUserId: actor.uid,
      actorName,
      action: 'DOCUMENT_UPLOADED',
      targetType: 'documents',
      targetId: id,
      details: `آپلود سند PDF «${params.title}» (${file.name})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `documents/${id}`);
  }
}

export async function fetchDocumentBlobUrl(document: OfficialDocument): Promise<string> {
  if (document.storageUrl) return document.storageUrl;
  try {
    const snap = await getDoc(doc(db, 'document_blobs', document.id));
    if (!snap.exists()) {
      throw new Error('محتوای فایل یافت نشد.');
    }
    return snap.data().base64Data as string;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `document_blobs/${document.id}`);
  }
}

export async function deleteOfficialDocument(actor: StaffUser, document: OfficialDocument): Promise<void> {
  try {
    await deleteDoc(doc(db, 'documents', document.id));
    try {
      await deleteDoc(doc(db, 'document_blobs', document.id));
    } catch {
      // Ignore if stored in Storage
    }
    await writeAuditLog({
      actorUserId: actor.uid,
      actorName: `${actor.firstName} ${actor.lastName}`,
      action: 'DOCUMENT_DELETED',
      targetType: 'documents',
      targetId: document.id,
      details: `حذف سند «${document.title}»`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `documents/${document.id}`);
  }
}

// =============================================================================
// Announcements & System Settings
// =============================================================================

export async function publishAnnouncement(params: {
  actor: StaffUser;
  title: string;
  description: string;
  priority: AnnouncementPriority;
  targetAudience: AnnouncementAudience;
  targetDepartmentId?: string;
  attachmentName?: string;
  attachmentUrl?: string;
  targetUsers: StaffUser[];
}): Promise<void> {
  const { actor, targetUsers } = params;
  const id = makeId('ann');
  const actorName = `${actor.firstName} ${actor.lastName}`;

  if (params.attachmentUrl && !isSafeHttpUrl(params.attachmentUrl)) {
    throw new Error('لینک پیوست معتبر نیست.');
  }

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'announcements', id), {
      id,
      title: sanitizeText(params.title, 160),
      description: sanitizeText(params.description, 3000),
      authorId: actor.uid,
      authorName: sanitizeText(actorName, 100),
      priority: params.priority,
      targetAudience: params.targetAudience,
      ...(params.targetDepartmentId ? { targetDepartmentId: params.targetDepartmentId } : {}),
      ...(params.attachmentName ? { attachmentName: sanitizeText(params.attachmentName, 180) } : {}),
      ...(params.attachmentUrl ? { attachmentUrl: sanitizeText(params.attachmentUrl, 512) } : {}),
      createdAt: now,
      updatedAt: now,
    });

    const recipients = targetUsers.filter((u) => {
      if (u.status !== 'APPROVED') return false;
      if (params.targetAudience === 'ALL_STAFF') return true;
      if (params.targetAudience === 'DEPARTMENT') return u.departmentId === params.targetDepartmentId;
      return ['founder', 'owner', 'manager', 'supervisor'].includes(u.rankId);
    });

    for (const u of recipients.slice(0, 80)) {
      const ntfId = makeId('ntf');
      batch.set(doc(db, 'notifications', ntfId), {
        id: ntfId,
        userId: u.uid,
        type: 'ANNOUNCEMENT',
        title: `اطلاعیه رسمی: ${sanitizeText(params.title, 100)}`,
        message: sanitizeText(params.description, 260),
        category: 'announcement',
        isRead: false,
        createdAt: now,
      });
    }

    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUserId: actor.uid,
      actorName: sanitizeText(actorName, 100),
      action: 'ANNOUNCEMENT_PUBLISHED',
      targetType: 'announcements',
      targetId: id,
      details: `انتشار اطلاعیه «${params.title}» با اولویت ${params.priority}`,
      timestamp: now,
    });

    await batch.commit();

    void dispatchNotificationEmails({
      recipients: recipients.slice(0, 50).map((u) => ({
        uid: u.uid,
        name: `${u.firstName} ${u.lastName}`,
      })),
      title: `اطلاعیه رسمی: ${sanitizeText(params.title, 100)}`,
      message: sanitizeText(params.description, 260),
      category: 'announcement',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncement(actor: StaffUser, ann: Announcement): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', ann.id));
    await writeAuditLog({
      actorUserId: actor.uid,
      actorName: `${actor.firstName} ${actor.lastName}`,
      action: 'ANNOUNCEMENT_DELETED',
      targetType: 'announcements',
      targetId: ann.id,
      details: `حذف اطلاعیه «${ann.title}»`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${ann.id}`);
  }
}

export async function updateSystemSettings(params: {
  actor: StaffUser;
  dailyRequiredMinutes: number;
  weeklyRequiredMinutes: number;
  requireInvitationCode: boolean;
  defaultInvitationCode: string;
  autoReminderMinutes: number;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'system_settings', 'config'), {
      id: 'config',
      dailyRequiredMinutes: params.dailyRequiredMinutes,
      weeklyRequiredMinutes: params.weeklyRequiredMinutes,
      timezone: 'Asia/Tehran',
      requireInvitationCode: params.requireInvitationCode,
      defaultInvitationCode: sanitizeText(params.defaultInvitationCode, 64),
      autoReminderMinutes: params.autoReminderMinutes,
      updatedBy: params.actor.uid,
      updatedAt: serverTimestamp(),
    });
    await writeAuditLog({
      actorUserId: params.actor.uid,
      actorName: `${params.actor.firstName} ${params.actor.lastName}`,
      action: 'SYSTEM_SETTINGS_UPDATED',
      targetType: 'system_settings',
      targetId: 'config',
      details: `تغییر حدنصاب روزانه به ${params.dailyRequiredMinutes} دقیقه و هفتگی به ${params.weeklyRequiredMinutes} دقیقه`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'system_settings/config');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function fetchVerificationHistory(reportId: string) {
  try {
    const q = query(
      collection(db, 'activity_verifications'),
      where('reportId', '==', reportId),
      orderBy('timestamp', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activity_verifications');
  }
}

export async function fetchMeetingParticipants(meetingId: string): Promise<MeetingParticipant[]> {
  try {
    const q = query(
      collection(db, 'meeting_participants'),
      where('meetingId', '==', meetingId),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MeetingParticipant);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'meeting_participants');
  }
}

export async function fetchAuditLogs(max = 100): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLog);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}

export async function fetchUserPermissionOverride(uid: string): Promise<UserPermissionOverride | null> {
  try {
    const snap = await getDoc(doc(db, 'user_permissions', uid));
    return snap.exists() ? (snap.data() as UserPermissionOverride) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `user_permissions/${uid}`);
  }
}

export async function fetchSystemSettings(): Promise<SystemSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'system_settings', 'config'));
    return snap.exists() ? (snap.data() as SystemSettings) : null;
  } catch {
    return null;
  }
}

// =============================================================================
// Tickets & Mandatory Rank Request Flow
// =============================================================================

export async function createTicket(params: {
  user: StaffUser;
  type: TicketType;
  title: string;
  requestedRankId?: string;
  teamspeakUsername?: string;
  discordUsername?: string;
  inGameName?: string;
  description: string;
  allUsers?: StaffUser[];
}): Promise<{ id: string; ticketCode: string }> {
  const parsed = ticketSchema.safeParse({
    type: params.type,
    title: params.title,
    requestedRankId: params.requestedRankId ?? '',
    teamspeakUsername: params.teamspeakUsername ?? '',
    discordUsername: params.discordUsername ?? '',
    inGameName: params.inGameName ?? '',
    description: params.description,
  });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'اطلاعات تیکت معتبر نیست.');
  }

  const id = makeId('tkt');
  const ticketCode = `TKT-${Date.now().toString().slice(-6)}`;
  const userName = `${params.user.firstName} ${params.user.lastName}`;
  const msgId = makeId('tmsg');

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'tickets', id), {
      id,
      ticketCode,
      userId: params.user.uid,
      userName: sanitizeText(userName, 100),
      userRankId: params.user.rankId,
      type: parsed.data.type,
      title: sanitizeText(parsed.data.title, 140),
      ...(parsed.data.requestedRankId
        ? { requestedRankId: sanitizeText(parsed.data.requestedRankId, 64) }
        : {}),
      ...(parsed.data.teamspeakUsername
        ? { teamspeakUsername: sanitizeText(parsed.data.teamspeakUsername, 64) }
        : {}),
      ...(parsed.data.discordUsername
        ? { discordUsername: sanitizeText(parsed.data.discordUsername, 64) }
        : {}),
      ...(parsed.data.inGameName
        ? { inGameName: sanitizeText(parsed.data.inGameName, 64) }
        : {}),
      description: sanitizeText(parsed.data.description, 2000),
      status: 'OPEN',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(doc(db, 'tickets', id, 'messages', msgId), {
      id: msgId,
      ticketId: id,
      senderId: params.user.uid,
      senderName: sanitizeText(userName, 100),
      senderRankName: params.user.rankId,
      isStaffReply: false,
      content: sanitizeText(parsed.data.description, 2000),
      createdAt: now,
    });

    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUserId: params.user.uid,
      actorName: sanitizeText(userName, 100),
      action: 'TICKET_CREATED',
      targetType: 'tickets',
      targetId: id,
      details: `ثبت تیکت ${ticketCode} (${parsed.data.type}): ${parsed.data.title}`,
      timestamp: now,
    });

    if (parsed.data.type === 'RANK_REQUEST' && params.allUsers && params.allUsers.length > 0) {
      const managers = params.allUsers.filter(
        (u) =>
          u.status === 'APPROVED' &&
          u.uid !== params.user.uid &&
          ['founder', 'owner', 'manager', 'supervisor'].includes(u.rankId),
      );
      for (const m of managers.slice(0, 20)) {
        const ntfId = makeId('ntf');
        batch.set(doc(db, 'notifications', ntfId), {
          id: ntfId,
          userId: m.uid,
          type: 'NEW_RANK_REQUEST_TICKET',
          title: 'درخواست جدید ثبت رنک کادر',
          message: `${userName} (@${params.user.username}) تیکت درخواست ثبت رنک (${ticketCode}) ثبت کرده است.`,
          category: 'ticket',
          isRead: false,
          createdAt: now,
        });
      }
    }

    await batch.commit();
    return { id, ticketCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tickets/${id}`);
  }
}

export async function fetchTicketMessages(ticketId: string): Promise<TicketMessage[]> {
  try {
    const q = query(
      collection(db, 'tickets', ticketId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(150),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TicketMessage);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `tickets/${ticketId}/messages`);
  }
}

export async function replyToTicket(params: {
  ticket: Ticket;
  sender: StaffUser;
  senderRankName: string;
  isStaffReply: boolean;
  content: string;
}): Promise<void> {
  const parsed = ticketReplySchema.safeParse({ content: params.content });
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'متن پاسخ معتبر نیست.');
  }

  const senderName = `${params.sender.firstName} ${params.sender.lastName}`;
  const msgId = makeId('tmsg');

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(doc(db, 'tickets', params.ticket.id, 'messages', msgId), {
      id: msgId,
      ticketId: params.ticket.id,
      senderId: params.sender.uid,
      senderName: sanitizeText(senderName, 100),
      senderRankName: sanitizeText(params.senderRankName, 64),
      isStaffReply: params.isStaffReply,
      content: sanitizeText(parsed.data.content, 2000),
      createdAt: now,
    });

    const ticketUpdate: Record<string, unknown> = {
      updatedAt: now,
    };
    if (params.isStaffReply && params.ticket.status === 'OPEN') {
      ticketUpdate.status = 'IN_PROGRESS';
      ticketUpdate.assignedToId = params.sender.uid;
      ticketUpdate.assignedToName = sanitizeText(senderName, 100);
    }
    batch.update(doc(db, 'tickets', params.ticket.id), ticketUpdate);

    if (params.isStaffReply && params.sender.uid !== params.ticket.userId) {
      const ntfId = makeId('ntf');
      batch.set(doc(db, 'notifications', ntfId), {
        id: ntfId,
        userId: params.ticket.userId,
        type: 'TICKET_REPLY',
        title: `پاسخ جدید به تیکت ${params.ticket.ticketCode}`,
        message: `${senderName} به تیکت «${params.ticket.title}» پاسخ داد.`,
        category: 'ticket',
        isRead: false,
        createdAt: now,
      });
    }

    await batch.commit();

    if (params.isStaffReply && params.sender.uid !== params.ticket.userId) {
      void dispatchNotificationEmails({
        recipients: [{ uid: params.ticket.userId, name: params.ticket.userName }],
        title: `پاسخ جدید به تیکت ${params.ticket.ticketCode}`,
        message: `${senderName} به تیکت «${params.ticket.title}» پاسخ داد.`,
        category: 'ticket',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `tickets/${params.ticket.id}/messages/${msgId}`);
  }
}

export async function updateTicketStatus(params: {
  ticket: Ticket;
  actor: StaffUser;
  status: TicketStatus;
  resolutionNote?: string;
}): Promise<void> {
  const actorName = `${params.actor.firstName} ${params.actor.lastName}`;
  const statusLabels: Record<TicketStatus, string> = {
    OPEN: 'باز',
    IN_PROGRESS: 'در حال بررسی',
    RESOLVED: 'حل‌شده',
    CLOSED: 'بسته‌شده',
  };

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'tickets', params.ticket.id), {
      status: params.status,
      assignedToId: params.actor.uid,
      assignedToName: sanitizeText(actorName, 100),
      ...(params.resolutionNote !== undefined
        ? { resolutionNote: sanitizeText(params.resolutionNote, 500) }
        : {}),
      updatedAt: now,
    });

    if (params.actor.uid !== params.ticket.userId) {
      const ntfId = makeId('ntf');
      batch.set(doc(db, 'notifications', ntfId), {
        id: ntfId,
        userId: params.ticket.userId,
        type: 'TICKET_STATUS_UPDATED',
        title: `تغییر وضعیت تیکت ${params.ticket.ticketCode}`,
        message: `وضعیت تیکت «${params.ticket.title}» به «${statusLabels[params.status]}» تغییر یافت.${params.resolutionNote ? ` توضیح: ${params.resolutionNote}` : ''}`,
        category: 'ticket',
        isRead: false,
        createdAt: now,
      });
    }

    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUserId: params.actor.uid,
      actorName: sanitizeText(actorName, 100),
      action: 'TICKET_STATUS_UPDATED',
      targetType: 'tickets',
      targetId: params.ticket.id,
      details: `تغییر وضعیت تیکت ${params.ticket.ticketCode} به ${params.status}`,
      timestamp: now,
    });

    await batch.commit();

    if (params.actor.uid !== params.ticket.userId) {
      void dispatchNotificationEmails({
        recipients: [{ uid: params.ticket.userId, name: params.ticket.userName }],
        title: `تغییر وضعیت تیکت ${params.ticket.ticketCode}`,
        message: `وضعیت تیکت «${params.ticket.title}» به «${statusLabels[params.status]}» تغییر یافت.${params.resolutionNote ? ` توضیح: ${params.resolutionNote}` : ''}`,
        category: 'ticket',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tickets/${params.ticket.id}`);
  }
}

export async function assignRankFromTicket(params: {
  ticket: Ticket;
  targetUser: StaffUser;
  actor: StaffUser;
  newRankId: string;
  newRankNameFa: string;
  newDepartmentId: string;
  note?: string;
}): Promise<void> {
  if (params.newRankId === 'founder' && params.actor.rankId !== 'founder') {
    throw new Error('فقط Caspian Founder مجاز به اعطای رنک Caspian Founder است.');
  }
  if (params.newRankId === 'member') {
    throw new Error('لطفاً یک رنک کادر معتبر برای اعطا انتخاب کنید.');
  }

  const actorName = `${params.actor.firstName} ${params.actor.lastName}`;
  const msgId = makeId('tmsg');
  const noteText =
    params.note?.trim() ||
    `رنک شما به «${params.newRankNameFa}» ارتقا یافت و دسترسی کامل کادر فعال شد.`;

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.update(doc(db, 'users', params.targetUser.uid), {
      rankId: params.newRankId,
      departmentId: params.newDepartmentId || params.targetUser.departmentId || 'support',
      status: 'APPROVED',
      updatedAt: now,
    });

    batch.update(doc(db, 'tickets', params.ticket.id), {
      status: 'RESOLVED',
      assignedToId: params.actor.uid,
      assignedToName: sanitizeText(actorName, 100),
      resolutionNote: sanitizeText(noteText, 500),
      updatedAt: now,
    });

    batch.set(doc(db, 'tickets', params.ticket.id, 'messages', msgId), {
      id: msgId,
      ticketId: params.ticket.id,
      senderId: params.actor.uid,
      senderName: sanitizeText(actorName, 100),
      senderRankName: params.actor.rankId,
      isStaffReply: true,
      content: sanitizeText(noteText, 2000),
      createdAt: now,
    });

    const ntfId = makeId('ntf');
    batch.set(doc(db, 'notifications', ntfId), {
      id: ntfId,
      userId: params.targetUser.uid,
      type: 'RANK_ASSIGNED',
      title: 'رنک کادر شما ثبت و فعال شد',
      message: `توسط ${actorName}، رنک «${params.newRankNameFa}» به حساب شما اختصاص داده شد. اکنون می‌توانید فعالیت روزانه خود را ثبت کنید.`,
      category: 'account',
      isRead: false,
      createdAt: now,
    });

    const audId = makeId('aud');
    batch.set(doc(db, 'audit_logs', audId), {
      id: audId,
      actorUserId: params.actor.uid,
      actorName: sanitizeText(actorName, 100),
      action: 'RANK_ASSIGNED_FROM_TICKET',
      targetType: 'users',
      targetId: params.targetUser.uid,
      details: `تخصیص رنک ${params.newRankId} به ${params.targetUser.username} از طریق تیکت ${params.ticket.ticketCode}`,
      timestamp: now,
    });

    await batch.commit();

    void dispatchNotificationEmails({
      recipients: [
        {
          uid: params.targetUser.uid,
          name: `${params.targetUser.firstName} ${params.targetUser.lastName}`,
        },
      ],
      title: 'رنک کادر شما ثبت و فعال شد',
      message: `توسط ${actorName}، رنک «${params.newRankNameFa}» به حساب شما اختصاص داده شد. اکنون می‌توانید فعالیت روزانه خود را ثبت کنید.`,
      category: 'account',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tickets/${params.ticket.id}`);
  }
}

export async function sendTestSelfNotification(user: StaffUser): Promise<{
  emailConfigured: boolean;
  emailSent: boolean;
  lastError?: string;
}> {
  const title = 'تست سیستم اعلان‌های کاسپین';
  const message = 'این اعلان آزمایشی برای بررسی دریافت اعلان در ویندوز و ایمیل شما ارسال شده است.';

  await createNotification({
    userId: user.uid,
    recipientName: `${user.firstName} ${user.lastName}`,
    type: 'SYSTEM_TEST',
    title,
    message,
    category: 'system',
    sendEmail: false,
  });

  const emailRes = await dispatchNotificationEmails({
    recipients: [{ uid: user.uid, name: `${user.firstName} ${user.lastName}` }],
    title,
    message,
    category: 'system',
  });

  return {
    emailConfigured: emailRes.configured,
    emailSent: emailRes.sentCount > 0,
    lastError: emailRes.lastError,
  };
}
