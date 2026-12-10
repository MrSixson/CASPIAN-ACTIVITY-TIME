import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import nodemailer, { type Transporter } from 'nodemailer';
import { z } from 'zod';

const PORT = 3000;
const HOST = '0.0.0.0';
const FOUNDER_EMAIL = 'aminjodaie314@gmail.com';
const HIGH_MGMT_RANKS = new Set(['founder', 'owner', 'manager', 'supervisor']);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const firebaseConfig = loadFirebaseConfig();
const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIRESTORE_DB_ID = firebaseConfig.firestoreDatabaseId || '(default)';

// =============================================================================
// Firebase ID Token Verification (RS256 via Google Public x509 Certificates)
// =============================================================================

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public verification certificates');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;

  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiresAt = now + Math.max(60_000, maxAgeMs);
  return cachedCerts;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

interface VerifiedFirebaseCaller {
  uid: string;
  email: string;
  emailVerified: boolean;
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseCaller> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token structure');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Invalid token issued-at timestamp');
  }
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer mismatch');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing subject');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(sigB64);
  if (!verifier.verify(cert, signature)) {
    throw new Error('Invalid token signature');
  }

  return {
    uid: payload.sub,
    email: String(payload.email || '').toLowerCase(),
    emailVerified: payload.email_verified === true,
  };
}

// =============================================================================
// Firestore REST Helpers (Executes under caller's verified Firebase token)
// =============================================================================

interface FirestoreFieldValue {
  stringValue?: string;
  booleanValue?: boolean;
}

interface FirestoreDocResponse {
  fields?: Record<string, FirestoreFieldValue>;
}

async function fetchFirestoreDoc(
  docPath: string,
  bearerToken: string,
): Promise<FirestoreDocResponse | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID,
  )}/databases/${encodeURIComponent(FIRESTORE_DB_ID)}/documents/${docPath}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`,
    },
  });

  if (res.status === 404 || res.status === 403) {
    return null;
  }
  if (!res.ok) {
    return null;
  }
  return (await res.json()) as FirestoreDocResponse;
}

// =============================================================================
// Rate Limiting & Email Transport
// =============================================================================

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function consumeEmailRateLimit(uid: string, requestedCount: number): boolean {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxEmailsPerWindow = 100;

  const existing = rateBuckets.get(uid);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(uid, { count: requestedCount, resetAt: now + windowMs });
    return true;
  }
  if (existing.count + requestedCount > maxEmailsPerWindow) {
    return false;
  }
  existing.count += requestedCount;
  return true;
}

function getEmailProvider(): 'resend' | 'smtp' | 'none' {
  if (process.env.RESEND_API_KEY) {
    return 'resend';
  }
  if (process.env.SMTP_HOST === 'smtp.resend.com' && process.env.SMTP_PASS) {
    return 'resend';
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return 'smtp';
  }
  return 'none';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getCategoryLabelFa(category: string): string {
  switch (category) {
    case 'activity':
      return 'گزارش و پایش فعالیت';
    case 'meeting':
      return 'جلسه رسمی';
    case 'announcement':
      return 'اطلاعیه مدیریت';
    case 'ticket':
      return 'تیکت و رنک';
    case 'account':
      return 'وضعیت حساب کادر';
    default:
      return 'اعلان سامانه';
  }
}

function buildCaspianEmailHtml(params: {
  recipientName: string;
  title: string;
  message: string;
  category: string;
}): string {
  const safeName = escapeHtml(params.recipientName || 'همکار گرامی');
  const safeTitle = escapeHtml(params.title);
  const safeMessage = escapeHtml(params.message).replace(/\n/g, '<br />');
  const safeCategory = escapeHtml(getCategoryLabelFa(params.category));
  const rawAppUrl = process.env.APP_URL || '';
  const appUrl =
    rawAppUrl.startsWith('https://') || rawAppUrl.startsWith('http://') ? rawAppUrl : '';

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background-color:#070B12;color:#FFFFFF;font-family:Tahoma,Arial,sans-serif;direction:rtl;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#0B1220;border:1px solid rgba(244,201,107,0.3);border-radius:16px;overflow:hidden;">
    <tr>
      <td style="padding:20px 24px;border-bottom:1px solid rgba(255,255,255,0.08);background:linear-gradient(135deg,#0B1220,#111C33);">
        <div style="font-size:12px;letter-spacing:2px;color:#F4C96B;font-weight:bold;">CASPIAN ACTIVITY TIME</div>
        <div style="font-size:18px;color:#FFFFFF;font-weight:bold;margin-top:6px;">${safeTitle}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;line-height:1.8;font-size:14px;color:#E5E7EB;">
        <div style="margin-bottom:12px;color:#9AA4B2;font-size:12px;">دسته‌بندی: <strong style="color:#F4C96B;">${safeCategory}</strong></div>
        <p style="margin:0 0 12px 0;color:#FFFFFF;">${safeName} عزیز،</p>
        <div style="padding:16px;border-radius:12px;background-color:#070B12;border:1px solid rgba(255,255,255,0.1);color:#FFFFFF;">
          ${safeMessage}
        </div>
        ${
          appUrl
            ? `<div style="margin-top:20px;">
                <a href="${escapeHtml(appUrl)}" style="display:inline-block;padding:10px 20px;border-radius:10px;background-color:#F4C96B;color:#070B12;font-weight:bold;font-size:13px;text-decoration:none;">ورود به پنل کاسپین</a>
              </div>`
            : ''
        }
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;border-top:1px solid rgba(255,255,255,0.08);font-size:11px;color:#9AA4B2;">
        این ایمیل به صورت خودکار از سامانه رسمی مدیریت کادر کاسپین رول‌پلی ارسال شده است.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

let smtpTransport: Transporter | null = null;

function getSmtpTransport(): Transporter {
  if (!smtpTransport) {
    const port = Number(process.env.SMTP_PORT || 465);
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === 'true'
        : port === 465;

    smtpTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return smtpTransport;
}

function resolveFromAddress(): string {
  const rawFrom = (process.env.SMTP_FROM || '').trim();
  if (rawFrom) {
    return rawFrom.includes('<') ? rawFrom : `Caspian Activity Time <${rawFrom}>`;
  }
  if (process.env.SMTP_USER && process.env.SMTP_USER.includes('@')) {
    return `Caspian Activity Time <${process.env.SMTP_USER}>`;
  }
  return 'Caspian Activity Time <onboarding@resend.dev>';
}

async function sendViaResendApi(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Resend failed (${res.status}): ${errText.slice(0, 180)}`);
  }
}

async function sendSingleEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const provider = getEmailProvider();
  const fromAddress = resolveFromAddress();

  if (provider === 'resend') {
    const apiKey =
      process.env.RESEND_API_KEY ||
      (process.env.SMTP_HOST === 'smtp.resend.com' ? process.env.SMTP_PASS || '' : '');
    try {
      await sendViaResendApi({
        apiKey,
        from: fromAddress,
        ...params,
      });
      return;
    } catch (resendErr) {
      if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
        const transport = getSmtpTransport();
        await transport.sendMail({
          from: fromAddress,
          to: params.to,
          subject: params.subject,
          text: params.text,
          html: params.html,
        });
        return;
      }
      throw resendErr;
    }
  }

  if (provider === 'smtp') {
    const transport = getSmtpTransport();
    await transport.sendMail({
      from: fromAddress,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
  }
}

const emailBatchSchema = z.object({
  recipients: z
    .array(
      z.object({
        uid: z
          .string()
          .trim()
          .min(1)
          .max(128)
          .regex(/^[a-zA-Z0-9_\-]+$/),
        name: z.string().trim().max(100).optional().default('همکار گرامی'),
      }),
    )
    .min(1)
    .max(50),
  title: z.string().trim().min(1).max(140),
  message: z.string().trim().min(1).max(600),
  category: z.string().trim().min(1).max(48).default('system'),
});

// =============================================================================
// Express Server & Vite Middleware
// =============================================================================

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/notifications/email-status', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        res.status(401).json({ error: 'Missing Authorization token' });
        return;
      }
      await verifyFirebaseIdToken(token);
      const provider = getEmailProvider();
      res.json({ configured: provider !== 'none' });
    } catch {
      res.status(401).json({ error: 'Invalid or expired token' });
    }
  });

  app.post('/api/notifications/send-email', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!token) {
        res.status(401).json({ error: 'Missing Authorization token' });
        return;
      }

      const caller = await verifyFirebaseIdToken(token);
      if (!caller.emailVerified) {
        res.status(403).json({ error: 'Verified email required' });
        return;
      }

      const parsed = emailBatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid email notification payload' });
        return;
      }

      const { recipients, title, message, category } = parsed.data;

      if (!consumeEmailRateLimit(caller.uid, recipients.length)) {
        res.status(429).json({ error: 'Email rate limit exceeded. Try again later.' });
        return;
      }

      const provider = getEmailProvider();
      if (provider === 'none') {
        res.json({ ok: true, configured: false, sentCount: 0 });
        return;
      }

      // Check caller's role in Firestore using their own Bearer token
      const callerDoc = await fetchFirestoreDoc(`users/${caller.uid}`, token);
      const callerStatus = callerDoc?.fields?.status?.stringValue;
      const callerRank = callerDoc?.fields?.rankId?.stringValue || 'member';
      const isCallerFounder = caller.email === FOUNDER_EMAIL || callerRank === 'founder';
      const isCallerMgmt = isCallerFounder || HIGH_MGMT_RANKS.has(callerRank);

      if (!isCallerFounder && callerStatus !== 'APPROVED') {
        res.status(403).json({ error: 'Caller account is not approved' });
        return;
      }

      let sentCount = 0;
      let skippedCount = 0;

      for (const recipient of recipients) {
        const isSelf = recipient.uid === caller.uid;
        if (!isSelf && !isCallerMgmt) {
          skippedCount++;
          continue;
        }

        const privateDoc = await fetchFirestoreDoc(`users/${recipient.uid}/private/info`, token);
        const notifyEmail = privateDoc?.fields?.notifyEmail?.booleanValue;
        if (notifyEmail === false) {
          skippedCount++;
          continue;
        }

        const targetEmail =
          privateDoc?.fields?.email?.stringValue || (isSelf ? caller.email : '');

        if (!targetEmail || !targetEmail.includes('@')) {
          skippedCount++;
          continue;
        }

        try {
          await sendSingleEmail({
            to: targetEmail,
            subject: `CASPIAN ACTIVITY TIME | ${title}`,
            text: `${recipient.name}\n\n${title}\n${message}`,
            html: buildCaspianEmailHtml({
              recipientName: recipient.name,
              title,
              message,
              category,
            }),
          });
          sentCount++;
        } catch (err) {
          const errorCode = err && typeof err === 'object' && 'code' in err && typeof err.code === 'string' ? err.code : 'unknown';
          console.error('[Caspian] Notification delivery failed:', { errorCode });
          skippedCount++;
        }
      }

      res.json({
        ok: true,
        configured: true,
        sentCount,
        skippedCount,
      });
    } catch {
      res.status(401).json({ error: 'Unauthorized request' });
    }
  });

  // Never return raw exception messages, stack traces, host details or provider responses.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const parseError = Boolean(err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed');
    const status = parseError ? 400 : 500;
    const code = parseError ? 'INPUT-001' : 'SYS-001';
    if (status === 500) {
      const errorCode = err && typeof err === 'object' && 'code' in err && typeof err.code === 'string' ? err.code : 'unknown';
      console.error('[Caspian] Unhandled API error:', { errorCode });
    }
    res.status(status).json({
      ok: false,
      error: {
        code,
        title: parseError ? 'اطلاعات ارسالی معتبر نیست' : 'انجام عملیات ممکن نشد',
        message: parseError
          ? 'ساختار درخواست معتبر نیست. اطلاعات را بررسی کنید.'
          : 'در حال حاضر انجام این عملیات ممکن نیست. چند لحظه دیگر دوباره تلاش کنید.',
        retryable: !parseError,
      },
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Caspian Activity Time server listening on http://${HOST}:${PORT}`);
  });
}

createApp();
