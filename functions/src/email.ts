import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { defineSecret, defineString } from 'firebase-functions/params';
import { onRequest } from 'firebase-functions/v2/https';

if (getApps().length === 0) initializeApp();

const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-c502fb56-d01e-4fff-a209-c5ce7e5cb130';
const db = DATABASE_ID === '(default)' ? getFirestore() : getFirestore(DATABASE_ID);
const resendApiKey = defineSecret('RESEND_API_KEY');
const smtpFrom = defineString('SMTP_FROM', { default: 'Caspian Activity Time <onboarding@resend.dev>' });
const founderEmail = 'aminjodaie314@gmail.com';
async function consumeEmailRateLimit(uid: string, requested: number): Promise<boolean> {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const limit = 100;
  const ref = db.doc('email_rate_limits/' + uid);

  return db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(ref);
    const current = snapshot.data();
    const resetAt = typeof current?.resetAt === 'number' ? current.resetAt : 0;
    const count = typeof current?.count === 'number' ? current.count : 0;

    if (!snapshot.exists || now >= resetAt) {
      transaction.set(ref, { count: requested, resetAt: now + windowMs });
      return requested <= limit;
    }
    if (count + requested > limit) return false;

    transaction.update(ref, { count: count + requested });
    return true;
  });
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export const emailApi = onRequest(
  { region: 'europe-west1', cors: true, secrets: [resendApiKey] },
  async (req, res) => {
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    const isStatus = req.path.endsWith('/email-status');
    const isSend = req.path.endsWith('/send-email');
    if (!isStatus && !isSend) {
      res.status(404).json({ error: 'Not found' }); return;
    }
    if ((isStatus && req.method !== 'GET') || (isSend && req.method !== 'POST')) {
      res.set('Allow', isStatus ? 'GET, OPTIONS' : 'POST, OPTIONS');
      res.status(405).json({ error: 'Method not allowed' }); return;
    }

    try {
      const authorization = req.header('authorization') || '';
      const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
      if (!token) { res.status(401).json({ error: 'Missing Authorization token' }); return; }

      let caller;
      try {
        caller = await getAuth().verifyIdToken(token, true);
      } catch {
        res.status(401).json({ error: 'Invalid or expired Authorization token' });
        return;
      }
      if (caller.email_verified !== true) { res.status(403).json({ error: 'Verified email required' }); return; }
      const callerSnap = await db.doc('users/' + caller.uid).get();
      const callerData = callerSnap.data();
      const isFounder = caller.email?.toLowerCase() === founderEmail &&
        callerData?.rankId === 'founder' && callerData?.status === 'APPROVED';
      if (!callerSnap.exists || callerData?.status !== 'APPROVED') {
        res.status(403).json({ error: 'Caller account is not approved' }); return;
      }
      const rankId = String(callerData?.rankId || 'member');
      const [roleSnap, overrideSnap] = await Promise.all([
        db.doc('roles/' + rankId).get(),
        db.doc('user_permissions/' + caller.uid).get(),
      ]);
      const rolePermissions = new Set<string>(
        Array.isArray(roleSnap.data()?.permissions) ? roleSnap.data()!.permissions as string[] : [],
      );
      const overrideData = overrideSnap.data();
      const grantedPermissions = new Set<string>(
        Array.isArray(overrideData?.grantedPermissions) ? overrideData.grantedPermissions : [],
      );
      const revokedPermissions = new Set<string>(
        Array.isArray(overrideData?.revokedPermissions) ? overrideData.revokedPermissions : [],
      );
      const recipientManagementPermissions = [
        'notification_management', 'account_management', 'staff_management',
        'activity_management', 'ticket_management', 'meeting_management',
        'announcement_management',
      ];
      const isManagement = isFounder || recipientManagementPermissions.some((permission) =>
        !revokedPermissions.has(permission) &&
        (rolePermissions.has(permission) || grantedPermissions.has(permission)),
      );

      const apiKey = resendApiKey.value();
      if (isStatus) {
        res.json({ configured: Boolean(apiKey), provider: apiKey ? 'resend' : 'none' });
        return;
      }
      if (!apiKey) {
        res.json({ ok: true, configured: false, provider: 'none', sentCount: 0 });
        return;
      }

      const body = (req.body ?? {}) as {
        recipients?: Array<{ uid?: string; name?: string }>;
        title?: string;
        message?: string;
        category?: string;
      };
      const recipients = body?.recipients;
      const title = typeof body?.title === 'string' ? body.title.trim() : '';
      const message = typeof body?.message === 'string' ? body.message.trim() : '';
      const category = typeof body?.category === 'string' ? body.category : 'system';
      if (!Array.isArray(recipients) || recipients.length < 1 || recipients.length > 50 ||
          title.length < 1 || title.length > 140 || message.length < 1 || message.length > 600) {
        res.status(400).json({ error: 'Invalid email notification payload' }); return;
      }
      if (!(await consumeEmailRateLimit(caller.uid, recipients.length))) {
        res.status(429).json({ error: 'Email rate limit exceeded. Try again later.' }); return;
      }

      let sentCount = 0;
      let skippedCount = 0;
      for (const recipient of recipients) {
        const uid = typeof recipient?.uid === 'string' ? recipient.uid : '';
        if (!/^[a-zA-Z0-9_-]{1,128}$/.test(uid)) { skippedCount++; continue; }
        const isSelf = uid === caller.uid;
        if (!isSelf && !isManagement) { skippedCount++; continue; }
        const privateSnap = await db.doc('users/' + uid + '/private/info').get();
        const privateData = privateSnap.data();
        if (!privateSnap.exists || privateData?.notifyEmail === false ||
            typeof privateData?.email !== 'string' || !privateData.email.includes('@')) {
          skippedCount++; continue;
        }
        const safeTitle = escapeHtml(title);
        const safeMessage = escapeHtml(message).replace(/\n/g, '<br />');
        const safeName = escapeHtml(typeof recipient?.name === 'string' ? recipient.name.slice(0, 100) : 'همکار گرامی');
        const from = smtpFrom.value();
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from,
            to: [privateData.email],
            subject: 'CASPIAN ACTIVITY TIME | ' + title,
            text: safeName + '\n\n' + title + '\n' + message,
            html: '<div dir="rtl" style="font-family:Tahoma,sans-serif;background:#070B12;color:#fff;padding:24px"><div style="max-width:560px;margin:auto;background:#0B1220;border:1px solid #F4C96B;border-radius:12px;padding:20px"><h2 style="color:#F4C96B">' + safeTitle + '</h2><p>' + safeName + '</p><p style="line-height:1.8">' + safeMessage + '</p><small>' + escapeHtml(category.slice(0,48)) + '</small></div></div>',
          }),
        });
        if (response.ok) sentCount++; else skippedCount++;
      }
      res.json({ ok: true, configured: true, provider: 'resend', sentCount, skippedCount });
    } catch (error) {
      console.error('Email API request failed', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  },
);
