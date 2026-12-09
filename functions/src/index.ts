import { getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret, defineString } from 'firebase-functions/params';

if (getApps().length === 0) initializeApp();

const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-c502fb56-d01e-4fff-a209-c5ce7e5cb130';
const db = DATABASE_ID === '(default)' ? getFirestore() : getFirestore(DATABASE_ID);
const resendApiKey = defineSecret('RESEND_API_KEY');
const smtpFrom = defineString('SMTP_FROM', { default: 'Caspian Activity Time <onboarding@resend.dev>' });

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
    secrets: [resendApiKey],
  },
  async (event) => {
    const apiKey = resendApiKey.value();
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
        from: smtpFrom.value(),
        to: [priv.email],
        subject: `CASPIAN ACTIVITY TIME | ${notif.title || 'اعلان جدید'}`,
        html: `<div dir="rtl" style="font-family:Tahoma,sans-serif;background:#070B12;color:#fff;padding:24px;"><div style="max-width:560px;margin:auto;background:#0B1220;border:1px solid #F4C96B;border-radius:12px;padding:20px;"><h2 style="color:#F4C96B;">${title}</h2><p style="line-height:1.8;">${message}</p></div></div>`,
      }),
    });
  },
);


// Authenticated email API is deployed alongside the scheduled functions.
export { emailApi } from './email.js';
