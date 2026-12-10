import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { FOUNDER_EMAIL } from '../types/caspian';
import { registerSchema, sanitizeText } from '../utils/validation';
import { ensureSystemBootstrapped } from './bootstrapService';

const USERNAME_CACHE_KEY = 'caspian_username_hints_v1';
const LOGIN_ATTEMPT_WINDOW_MS = 60_000;
const MAX_LOGIN_ATTEMPTS = 5;
const loginAttempts: number[] = [];

function checkRateLimit(): void {
  const now = Date.now();
  while (loginAttempts.length > 0 && now - loginAttempts[0] > LOGIN_ATTEMPT_WINDOW_MS) {
    loginAttempts.shift();
  }
  if (loginAttempts.length >= MAX_LOGIN_ATTEMPTS) {
    throw new Error('تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً ۶۰ ثانیه صبر کنید.');
  }
  loginAttempts.push(now);
}

function rememberUsernameHint(username: string, email: string): void {
  try {
    const raw = localStorage.getItem(USERNAME_CACHE_KEY);
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[username.toLowerCase()] = email;
    localStorage.setItem(USERNAME_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

function resolveRememberedEmail(identifier: string): string | null {
  try {
    const raw = localStorage.getItem(USERNAME_CACHE_KEY);
    if (!raw) return null;
    const map: Record<string, string> = JSON.parse(raw);
    return map[identifier.toLowerCase()] ?? null;
  } catch {
    return null;
  }
}

function generateStaffCode(uid: string): string {
  const tail = uid.slice(-5).toUpperCase().replace(/[^A-Z0-9]/g, '7');
  return `CSP-${tail}`;
}

function buildSafeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const inFlightProvisions = new Map<string, Promise<{ created: boolean; status: string }>>();
let activeRegistrationCount = 0;

export function shouldAutoProvision(): boolean {
  return activeRegistrationCount === 0;
}

export async function provisionUserProfileIfMissing(
  firebaseUser: User,
  overrides?: {
    firstName?: string;
    lastName?: string;
    username?: string;
    teamspeakUsername?: string;
    discordUsername?: string;
    invitationCode?: string;
  },
): Promise<{ created: boolean; status: string }> {
  const existingPromise = inFlightProvisions.get(firebaseUser.uid);
  if (existingPromise && !overrides) {
    return existingPromise;
  }

  const run = async (): Promise<{ created: boolean; status: string }> => {
    return await executeProvisionUserProfile(firebaseUser, overrides);
  };

  const promise = run().finally(() => {
    if (inFlightProvisions.get(firebaseUser.uid) === promise) {
      inFlightProvisions.delete(firebaseUser.uid);
    }
  });
  inFlightProvisions.set(firebaseUser.uid, promise);
  return promise;
}

async function executeProvisionUserProfile(
  firebaseUser: User,
  overrides?: {
    firstName?: string;
    lastName?: string;
    username?: string;
    teamspeakUsername?: string;
    discordUsername?: string;
    invitationCode?: string;
  },
): Promise<{ created: boolean; status: string }> {
  const userRef = doc(db, 'users', firebaseUser.uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`);
  }

  const isFounderEmail =
    firebaseUser.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase() &&
    firebaseUser.emailVerified;

  if (snap.exists()) {
    const existingData = snap.data();
    try {
      const updates: Record<string, unknown> = {
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      // Site Founder identity is separate from the staff rank.
      // Migrate the legacy owner profile once: the old app incorrectly stored
      // the owner as the Caspian Founder rank. Keep the requested Supervisor rank
      // persisted, while leaving all later rank changes untouched.
      if (isFounderEmail && existingData.rankId === 'founder') {
        updates.rankId = 'supervisor';
      }
      if (isFounderEmail && existingData.status !== 'APPROVED') {
        updates.status = 'APPROVED';
      }
      await updateDoc(userRef, updates);
    } catch {
      // Non-critical login timestamp update
    }

    if (isFounderEmail) {
      await ensureSystemBootstrapped(firebaseUser.uid);
    }
    return {
      created: false,
      status: isFounderEmail ? 'APPROVED' : existingData.status,
    };
  }

  const displayParts = (firebaseUser.displayName ?? '').trim().split(/\s+/).filter(Boolean);
  const firstName = sanitizeText(overrides?.firstName || displayParts[0] || 'عضو', 64) || 'عضو';
  const lastName =
    sanitizeText(overrides?.lastName || displayParts.slice(1).join(' ') || 'کاسپین', 64) || 'کاسپین';
  const rawUsername = (
    overrides?.username ||
    (isFounderEmail ? 'AminJodaie' : firebaseUser.email?.split('@')[0]) ||
    `staff_${firebaseUser.uid.slice(0, 6)}`
  )
    .replace(/[^a-zA-Z0-9_.-]/g, '_')
    .slice(0, 36);
  const baseUsername = rawUsername.length >= 3 ? rawUsername : `staff_${firebaseUser.uid.slice(0, 6)}`;

  // New non-founder accounts must wait for explicit management approval.
  const initialStatus = isFounderEmail ? 'APPROVED' : 'PENDING';
  // The Site Founder owns the platform, but their staff rank is independent.
  // Start the owner's organizational profile at Supervisor, not Caspian Founder.
  const initialRank = isFounderEmail ? 'supervisor' : 'member';

  try {
    const now = serverTimestamp();

    // Create the main profile first. Optional records must never block sign-up.
    await setDoc(userRef, {
      uid: firebaseUser.uid,
      staffCode: generateStaffCode(firebaseUser.uid),
      firstName,
      lastName,
      username: baseUsername,
      photoURL: (firebaseUser.photoURL || '').slice(0, 512),
      teamspeakUsername: sanitizeText(overrides?.teamspeakUsername || '', 64),
      discordUsername: sanitizeText(overrides?.discordUsername || '', 64),
      rankId: initialRank,
      departmentId: isFounderEmail ? 'executive' : 'support',
      status: initialStatus,
      totalApprovedMinutes: 0,
      lastLoginAt: now,
      createdAt: now,
      updatedAt: now,
    });

    try {
      await setDoc(doc(db, 'users', firebaseUser.uid, 'private', 'info'), {
        uid: firebaseUser.uid,
        email: (firebaseUser.email || `${firebaseUser.uid}@caspian.local`).slice(0, 160),
        invitationCode: sanitizeText(overrides?.invitationCode || '', 64),
        notifyActivityWarnings: true,
        notifyMeetings: true,
        notifyChat: true,
        notifyAnnouncements: true,
        notifyDesktop: true,
        notifyEmail: true,
        updatedAt: now,
      });
    } catch (privateInfoError) {
      console.warn('Profile created, but optional private settings could not be saved:', privateInfoError);
    }

    // Audit logging is also non-critical and handled separately below.

    try {
      const auditId = buildSafeId('aud');
      await setDoc(doc(db, 'audit_logs', auditId), {
        id: auditId,
        actorUserId: firebaseUser.uid,
        actorName: sanitizeText(`${firstName} ${lastName}`, 100) || 'کاربر کاسپین',
        action: 'ACCOUNT_CREATED',
        targetType: 'users',
        targetId: firebaseUser.uid,
        details: isFounderEmail
          ? 'راه‌اندازی و ورود بنیان‌گذار سامانه کاسپین'
          : `ثبت‌نام عضو جدید با رنک پیش‌فرض Member (${baseUsername})`,
        timestamp: serverTimestamp(),
      });
    } catch (auditError) {
      console.warn('Account created, but its audit entry could not be saved:', auditError);
    }

    if (isFounderEmail) {
      await ensureSystemBootstrapped(firebaseUser.uid);
    }

    return { created: true, status: initialStatus };
  } catch (error) {
    // If another concurrent session created the profile in the meantime, return it gracefully
    try {
      const retrySnap = await getDoc(userRef);
      if (retrySnap.exists()) {
        if (isFounderEmail) {
          await ensureSystemBootstrapped(firebaseUser.uid);
        }
        return { created: false, status: retrySnap.data().status };
      }
    } catch {
      // Proceed to structured error handler
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function loginWithGoogle(rememberMe = true): Promise<void> {
  checkRateLimit();
  await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    await provisionUserProfileIfMissing(credential.user);
    if (credential.user.email) {
      const usernameGuess = credential.user.email.split('@')[0];
      rememberUsernameHint(usernameGuess, credential.user.email);
      if (credential.user.email.toLowerCase() === FOUNDER_EMAIL.toLowerCase()) {
        rememberUsernameHint('AminJodaie', credential.user.email);
      }
    }
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code || '';
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'مرورگر پنجره ورود گوگل (Popup) را مسدود کرده است. لطفاً اجازه نمایش پنجره‌های بازشو را فعال کرده و دوباره کلیک کنید.',
      );
    }
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('پنجره ورود گوگل قبل از تکمیل احراز هویت بسته شد. لطفاً مجدداً امتحان کنید.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'دامنه فعلی در بخش Authorized domains کنسول Firebase مجاز نشده است. لطفاً دامنه را در Firebase Console > Authentication > Settings اضافه کنید.',
      );
    }
    throw error;
  }
}

export async function loginWithEmailOrUsername(params: {
  identifier: string;
  password: string;
  rememberMe: boolean;
}): Promise<void> {
  checkRateLimit();
  const trimmed = params.identifier.trim();
  if (!trimmed || !params.password) {
    throw new Error('لطفاً نام کاربری یا ایمیل و رمز عبور را وارد کنید.');
  }

  let targetEmail = trimmed;
  if (!trimmed.includes('@')) {
    const cachedEmail =
      resolveRememberedEmail(trimmed) ||
      (trimmed.toLowerCase() === 'aminjodaie' ? FOUNDER_EMAIL : null);
    if (!cachedEmail) {
      throw new Error(
        'برای حفظ امنیت و حریم خصوصی اطلاعات کاربران، در ورود از دستگاه جدید لطفاً آدرس ایمیل ثبت‌شده خود را وارد کنید (پس از ورود، نام کاربری در این مرورگر ذخیره می‌شود).',
      );
    }
    targetEmail = cachedEmail;
  }

  await setPersistence(
    auth,
    params.rememberMe ? browserLocalPersistence : browserSessionPersistence,
  );

  try {
    const credential = await signInWithEmailAndPassword(auth, targetEmail, params.password);
    await provisionUserProfileIfMissing(credential.user);
    if (params.rememberMe && !trimmed.includes('@')) {
      rememberUsernameHint(trimmed, targetEmail);
    }
    if (credential.user.email) {
      const snap = await getDoc(doc(db, 'users', credential.user.uid));
      const uname = snap.exists() ? snap.data().username : null;
      if (uname && params.rememberMe) {
        rememberUsernameHint(uname, credential.user.email);
      }
      const auditId = buildSafeId('aud');
      await setDoc(doc(db, 'audit_logs', auditId), {
        id: auditId,
        actorUserId: credential.user.uid,
        actorName: snap.exists()
          ? `${snap.data().firstName} ${snap.data().lastName}`
          : credential.user.email,
        action: 'LOGIN_SUCCESS',
        targetType: 'session',
        targetId: credential.user.uid,
        details: 'ورود موفق به سامانه کاسپین',
        timestamp: serverTimestamp(),
      });
    }
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code || '';
    const message = error instanceof Error ? error.message : '';
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/password-login-disabled' ||
      message.includes('PASSWORD_LOGIN_DISABLED')
    ) {
      throw new Error(
        'روش ورود با ایمیل و رمز عبور در کنسول Firebase هنوز فعال نشده است. بنیان‌گذار می‌تواند از Firebase Console > Authentication > Sign-in method آن را فعال کند، یا هم‌اکنون از ورود با حساب گوگل استفاده نمایید.',
      );
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      throw new Error('نام کاربری/ایمیل یا رمز عبور اشتباه است.');
    }
    if (code === 'auth/too-many-requests') {
      throw new Error('تلاش‌های ناموفق بیش از حد مجاز بوده است. لطفاً دقایقی دیگر تلاش کنید.');
    }
    throw error;
  }
}

export async function registerStaffAccount(rawInput: {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  teamspeakUsername?: string;
  discordUsername?: string;
  invitationCode?: string;
}): Promise<void> {
  const parsed = registerSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || 'اطلاعات واردشده معتبر نیست.');
  }
  const input = parsed.data;
  const usernameLower = input.username.toLowerCase();

  activeRegistrationCount += 1;
  try {
    const credential = await createUserWithEmailAndPassword(auth, input.email, input.password);
    const firebaseUser = credential.user;

    await updateProfile(firebaseUser, {
      displayName: `${input.firstName} ${input.lastName}`,
    });

    // Check username uniqueness reservation
    const usernameRef = doc(db, 'usernames', usernameLower);
    const existingUsername = await getDoc(usernameRef);
    if (existingUsername.exists()) {
      throw new Error('این نام کاربری قبلاً در سامانه ثبت شده است. لطفاً نام دیگری انتخاب کنید.');
    }

    // Fail closed if invitation settings cannot be read. Do not silently
    // bypass a configured invitation requirement during a Firestore outage.
    const settingsSnap = await getDoc(doc(db, 'system_settings', 'config'));
    if (settingsSnap.exists()) {
      const cfg = settingsSnap.data();
      if (
        cfg.requireInvitationCode === true &&
        (!cfg.defaultInvitationCode || input.invitationCode !== cfg.defaultInvitationCode)
      ) {
        throw new Error('کد دعوت مدیریتی معتبر نیست.');
      }
    }

    await setDoc(usernameRef, {
      uid: firebaseUser.uid,
      createdAt: serverTimestamp(),
    });

    await provisionUserProfileIfMissing(firebaseUser, {
      firstName: input.firstName,
      lastName: input.lastName,
      username: usernameLower,
      teamspeakUsername: input.teamspeakUsername,
      discordUsername: input.discordUsername,
      invitationCode: input.invitationCode,
    });

    rememberUsernameHint(usernameLower, input.email);

    try {
      await sendEmailVerification(firebaseUser);
    } catch {
      // Email verification dispatch attempted
    }
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/operation-not-allowed') {
      throw new Error(
        'ثبت‌نام با ایمیل/رمز عبور در Firebase Console فعال نشده است. لطفاً در بخش Authentication > Sign-in method گزینه Email/Password را فعال کنید یا با حساب گوگل وارد شوید.',
      );
    }
    if (code === 'auth/email-already-in-use') {
      throw new Error('این ایمیل قبلاً در سامانه ثبت شده است.');
    }
    throw error;
  } finally {
    activeRegistrationCount = Math.max(0, activeRegistrationCount - 1);
  }
}

export async function requestPasswordReset(email: string): Promise<void> {
  if (!email.trim() || !email.includes('@')) {
    throw new Error('لطفاً یک آدرس ایمیل معتبر وارد کنید.');
  }
  try {
    await sendPasswordResetEmail(auth, email.trim());
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (code === 'auth/user-not-found') {
      throw new Error('حسابی با این ایمیل یافت نشد.');
    }
    throw error;
  }
}

export async function resendVerificationEmail(): Promise<void> {
  if (!auth.currentUser) throw new Error('کاربر وارد نشده است.');
  await sendEmailVerification(auth.currentUser);
}

export async function linkOrUpdatePassword(
  newPassword: string,
  confirmPassword: string,
): Promise<'linked' | 'updated'> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('برای تنظیم رمز عبور باید ابتدا با حساب خود وارد شده باشید.');
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    throw new Error('رمز عبور باید حداقل ۸ و حداکثر ۱۲۸ کاراکتر باشد.');
  }
  if (newPassword !== confirmPassword) {
    throw new Error('رمز عبور و تکرار آن مطابقت ندارند.');
  }

  const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');

  try {
    if (hasPasswordProvider) {
      await updatePassword(user, newPassword);
      return 'updated';
    }
    const credential = EmailAuthProvider.credential(user.email, newPassword);
    await linkWithCredential(user, credential);
    return 'linked';
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code || '';
    const message = error instanceof Error ? error.message : '';
    if (code === 'auth/provider-already-linked') {
      await updatePassword(user, newPassword);
      return 'updated';
    }
    if (
      code === 'auth/operation-not-allowed' ||
      code === 'auth/password-login-disabled' ||
      message.includes('PASSWORD_LOGIN_DISABLED')
    ) {
      throw new Error(
        'روش ورود Email/Password در Firebase Console هنوز فعال نشده است. ابتدا در Firebase Console > Authentication > Sign-in method گزینه Email/Password را فعال و ذخیره کنید، سپس دوباره تلاش نمایید.',
      );
    }
    if (code === 'auth/requires-recent-login') {
      throw new Error(
        'برای امنیت بیشتر، لطفاً یک بار از حساب خارج شده و مجدداً با Google وارد شوید، سپس بلافاصله رمز عبور را ثبت کنید.',
      );
    }
    if (code === 'auth/weak-password') {
      throw new Error('رمز عبور انتخاب‌شده ضعیف است. لطفاً ترکیب قوی‌تری با حداقل ۸ کاراکتر انتخاب کنید.');
    }
    throw error;
  }
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}
