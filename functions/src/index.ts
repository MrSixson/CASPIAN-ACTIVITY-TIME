import { createHash, timingSafeEqual } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

initializeApp();

const DATABASE_ID = 'ai-studio-c502fb56-d01e-4fff-a209-c5ce7e5cb130';
const db = getFirestore(DATABASE_ID);

/**
 * Validates an invitation code without exposing private system settings to the
 * browser. Requires an authenticated, not-yet-provisioned account and applies
 * a per-IP attempt limit.
 */
export const validateInvitationCode = onCall({ enforceAppCheck: true }, async (request) => {
  if (!request.auth?.uid) {
    throw new HttpsError('unauthenticated', 'Authentication is required.');
  }

  const code = typeof request.data?.code === 'string' ? request.data.code : '';
  if (code.length > 64) {
    throw new HttpsError('invalid-argument', 'Invalid invitation code format.');
  }

  const profileSnap = await db.doc(`users/${request.auth.uid}`).get();
  if (profileSnap.exists) {
    throw new HttpsError('permission-denied', 'Invitation validation is only available during registration.');
  }

  const ip = request.rawRequest.ip || 'unknown';
  const rateKey = createHash('sha256').update(ip).digest('hex');
  const rateRef = db.doc(`_security_rate_limits/invitation_${rateKey}`);
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;

  await db.runTransaction(async (tx) => {
    const rateSnap = await tx.get(rateRef);
    const startedAt = rateSnap.get('windowStartedAt')?.toMillis?.() ?? 0;
    const attempts = Number(rateSnap.get('attempts') ?? 0);
    if (startedAt && now - startedAt < windowMs) {
      if (attempts >= 10) {
        throw new HttpsError('resource-exhausted', 'Too many invitation attempts. Try again later.');
      }
      tx.update(rateRef, { attempts: attempts + 1, updatedAt: new Date(now) });
    } else {
      tx.set(rateRef, { attempts: 1, windowStartedAt: new Date(now), updatedAt: new Date(now) });
    }
  });

  const settingsSnap = await db.doc('system_settings/config').get();
  const settings = settingsSnap.data();
  const required = settings?.requireInvitationCode === true;
  if (!required) return { valid: true, required: false };

  const secretSnap = await db.doc('system_secrets/invitation').get();
  const secret = secretSnap.data();
  const expected = typeof secret?.code === 'string' ? secret.code : '';
  if (!expected) {
    throw new HttpsError('failed-precondition', 'Invitation validation is not configured.');
  }

  const supplied = Buffer.from(code, 'utf8');
  const expectedBytes = Buffer.from(expected, 'utf8');
  const valid = supplied.length === expectedBytes.length &&
    (supplied.length === 0 || timingSafeEqual(supplied, expectedBytes));
  return { valid, required: true };
});

function getTehranDateStr(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Scheduled Daily Activity Monitoring (Asia/Tehran 22:30 IRST)
 * Sends deduplicated warning notifications to approved staff below daily required hours.
 */
export const dailyActivityMonitor = onSchedule(
  {
    schedule: '30 22 * * *',
    timeZone: 'Asia/Tehran',
  },
  async () => {
    const today = getTehranDateStr();
    const settingsSnap = await db.doc('system_settings/config').get();
    const dailyRequiredMinutes = settingsSnap.exists
      ? Number(settingsSnap.data()?.dailyRequiredMinutes ?? 180)
      : 180;
    const reqHours = (dailyRequiredMinutes / 60).toFixed(1).replace(/\.0$/, '');

    const usersSnap = await db.collection('users').where('status', '==', 'APPROVED').get();
    const reportsSnap = await db
      .collection('activity_reports')
      .where('dateGregorian', '==', today)
      .get();

    const minutesByUser = new Map<string, number>();
    for (const docSnap of reportsSnap.docs) {
      const r = docSnap.data();
      if (r.status === 'APPROVED' || r.status === 'VERIFIED_BY_FOUNDER') {
        minutesByUser.set(r.userId, (minutesByUser.get(r.userId) ?? 0) + Number(r.durationMinutes ?? 0));
      }
    }

    const batch = db.batch();
    let writes = 0;

    for (const userDoc of usersSnap.docs) {
      const uid = userDoc.id;
      const done = minutesByUser.get(uid) ?? 0;
      if (done >= dailyRequiredMinutes) continue;

      const notifId = `warn_${uid}_${today}`;
      const notifRef = db.doc(`notifications/${notifId}`);
      const existing = await notifRef.get();
      if (existing.exists) continue;

      batch.set(notifRef, {
        id: notifId,
        userId: uid,
        type: 'ACTIVITY_WARNING',
        title: 'هشدار فعالیت کاسپین',
        message: `شما امروز هنوز حداقل ${reqHours} ساعت فعالیت موردنیاز خود را تکمیل نکرده‌اید.`,
        category: 'activity',
        isRead: false,
        dedupeKey: notifId,
        createdAt: FieldValue.serverTimestamp(),
      });
      writes++;
    }

    if (writes > 0) {
      await batch.commit();
    }
  },
);

/**
 * Scheduled Meeting Reminder Job (Every 15 minutes, Asia/Tehran)
 */
export const meetingReminderJob = onSchedule(
  {
    schedule: '*/15 * * * *',
    timeZone: 'Asia/Tehran',
  },
  async () => {
    const now = new Date();
    const today = getTehranDateStr(now);
    const tehranTimeNow = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Tehran',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
    const [nowH, nowM] = tehranTimeNow.split(':').map(Number);
    const nowTotalMins = nowH * 60 + nowM;

    const settingsSnap = await db.doc('system_settings/config').get();
    const leadMins = settingsSnap.exists ? Number(settingsSnap.data()?.autoReminderMinutes ?? 30) : 30;

    const meetingsSnap = await db
      .collection('meetings')
      .where('status', '==', 'SCHEDULED')
      .where('dateGregorian', '==', today)
      .get();

    const batch = db.batch();
    let writes = 0;

    for (const mDoc of meetingsSnap.docs) {
      const m = mDoc.data();
      const [mh, mm] = String(m.timeTehran || '').split(':').map(Number);
      if (Number.isNaN(mh) || Number.isNaN(mm)) continue;
      const diff = mh * 60 + mm - nowTotalMins;
      if (diff < 0 || diff > leadMins) continue;

      const participants: string[] = Array.isArray(m.participantIds) ? m.participantIds : [];
      for (const uid of participants) {
        const notifId = `mtg_rem_${mDoc.id}_${uid}`;
        const notifRef = db.doc(`notifications/${notifId}`);
        const existsSnap = await notifRef.get();
        if (existsSnap.exists) continue;

        batch.set(notifRef, {
          id: notifId,
          userId: uid,
          type: 'MEETING_REMINDER',
          title: 'یادآوری جلسه رسمی کاسپین',
          message: `جلسه «${m.title}» تا دقایقی دیگر (ساعت ${m.timeTehran} به وقت تهران) در بستر ${m.platform} آغاز می‌شود.`,
          category: 'meeting',
          isRead: false,
          dedupeKey: notifId,
          createdAt: FieldValue.serverTimestamp(),
        });
        writes++;
      }
    }

    if (writes > 0) {
      await batch.commit();
    }
  },
);

/**
 * Automatic Email Dispatch on New Notification Document (when RESEND_API_KEY is configured in Cloud Functions)
 */
export const emailNotificationOnCreate = onDocumentCreated(
  {
    document: 'notifications/{notificationId}',
    database: DATABASE_ID,
  },
  async (event) => {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return;

    const notif = event.data?.data();
    if (!notif || !notif.userId) return;

    const privateSnap = await db.doc(`users/${notif.userId}/private/info`).get();
    if (!privateSnap.exists) return;
    const priv = privateSnap.data();
    if (priv?.notifyEmail === false || !priv?.email) return;

    const escape = (s: string) =>
      String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const title = escape(notif.title || 'اعلان جدید کاسپین');
    const message = escape(notif.message || '').replace(/\n/g, '<br />');

    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.SMTP_FROM || 'Caspian Activity Time <onboarding@resend.dev>',
        to: [priv.email],
        subject: `CASPIAN ACTIVITY TIME | ${notif.title || 'اعلان جدید'}`,
        html: `<div dir="rtl" style="font-family:Tahoma,sans-serif;background:#070B12;color:#fff;padding:24px;"><div style="max-width:560px;margin:auto;background:#0B1220;border:1px solid #F4C96B;border-radius:12px;padding:20px;"><h2 style="color:#F4C96B;">${title}</h2><p style="line-height:1.8;">${message}</p></div></div>`,
      }),
    });
  },
);

// Authenticated email API used by Firebase Hosting /api rewrites.
export { emailApi } from './email.js';
