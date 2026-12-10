import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { provisionUserProfileIfMissing, shouldAutoProvision } from '../services/authService';
import {
  FOUNDER_EMAIL,
  PERMISSION_CATALOG,
  type PermissionKey,
  type Role,
  type StaffUser,
  type SystemSettings,
  type UserPermissionOverride,
  type UserPrivateInfo,
} from '../types/caspian';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  staffProfile: StaffUser | null;
  profileError: string | null;
  retryProfileProvision: () => Promise<void>;
  privateInfo: UserPrivateInfo | null;
  currentRole: Role | null;
  permissionOverride: UserPermissionOverride | null;
  systemSettings: SystemSettings | null;
  effectivePermissions: Set<PermissionKey>;
  isFounder: boolean;
  isApproved: boolean;
  hasPermission: (perm: PermissionKey) => boolean;
  refreshUserSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [staffProfile, setStaffProfile] = useState<StaffUser | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [currentRole, setCurrentRole] = useState<Role | null>(null);
  const [permissionOverride, setPermissionOverride] = useState<UserPermissionOverride | null>(null);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setStaffProfile(null);
      setProfileError(null);

      // Authentication is ready as soon as Firebase resolves the session.
      // Never block the whole application on a Firestore provisioning request.
      setAuthReady(true);

      if (user) {
        if (shouldAutoProvision()) {
          void provisionUserProfileIfMissing(user).catch((error) => {
            setProfileError(error instanceof Error ? error.message : 'ساخت پروفایل کاربر ناموفق بود.');
          });
        }
      } else {
        setStaffProfile(null);
        setProfileError(null);
        setPrivateInfo(null);
        setCurrentRole(null);
        setPermissionOverride(null);
      }
    });
    return unsub;
  }, []);

  // Subscribe to current user profile & private info
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid) return;
    const uid = firebaseUser.uid;

    const unsubUser = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setStaffProfile(snap.data() as StaffUser);
          setProfileError(null);
        } else {
          setStaffProfile(null);
          setProfileError('حساب ورود ساخته شده، اما پروفایل سازمانی آن در پایگاه داده وجود ندارد. برای بازیابی، تلاش مجدد را بزنید.');
        }
      },
      (err) => {
        setProfileError(err instanceof Error ? err.message : 'دریافت پروفایل از پایگاه داده ناموفق بود.');
        console.error('Unable to load Caspian user profile:', err);
      },
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid, 'private', 'info'),
      (snap) => {
        setPrivateInfo(snap.exists() ? (snap.data() as UserPrivateInfo) : null);
      },
      () => {
        // Private info may still be provisioning during signup
      },
    );

    const unsubOverride = onSnapshot(
      doc(db, 'user_permissions', uid),
      (snap) => {
        setPermissionOverride(snap.exists() ? (snap.data() as UserPermissionOverride) : null);
      },
      () => {
        setPermissionOverride(null);
      },
    );

    const unsubSettings = onSnapshot(
      doc(db, 'system_settings', 'config'),
      (snap) => {
        setSystemSettings(snap.exists() ? (snap.data() as SystemSettings) : null);
      },
      () => {
        // Fallback defaults used before Founder bootstraps
      },
    );

    return () => {
      unsubUser();
      unsubPrivate();
      unsubOverride();
      unsubSettings();
    };
  }, [authReady, firebaseUser?.uid]);

  // Subscribe to current user's role doc
  const rankId = staffProfile?.rankId;
  const profileStatus = staffProfile?.status;
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !rankId) {
      setCurrentRole(null);
      return;
    }
    if (profileStatus !== 'APPROVED' && firebaseUser.email?.toLowerCase() !== FOUNDER_EMAIL) {
      return;
    }
    const unsubRole = onSnapshot(
      doc(db, 'roles', rankId),
      (snap) => {
        setCurrentRole(snap.exists() ? (snap.data() as Role) : null);
      },
      () => {
        setCurrentRole(null);
      },
    );
    return unsubRole;
  }, [authReady, firebaseUser?.uid, firebaseUser?.email, rankId, profileStatus]);

  // Site Founder is an account-level platform owner identity. The
  // organizational "founder" rank is a separate, assignable staff rank.
  const isFounder = Boolean(
    firebaseUser?.emailVerified &&
      firebaseUser.email?.toLowerCase() === FOUNDER_EMAIL.toLowerCase(),
  );

  const isApproved = Boolean(
    isFounder || (firebaseUser?.emailVerified && staffProfile?.status === 'APPROVED'),
  );

  const effectivePermissions = useMemo(() => {
    if (isFounder) {
      return new Set<PermissionKey>(PERMISSION_CATALOG.map((p) => p.id));
    }
    const set = new Set<PermissionKey>(currentRole?.permissions ?? []);
    if (permissionOverride) {
      for (const p of permissionOverride.grantedPermissions) set.add(p);
      for (const p of permissionOverride.revokedPermissions) set.delete(p);
    }
    return set;
  }, [isFounder, currentRole, permissionOverride]);

  const hasPermission = (perm: PermissionKey) => isFounder || (isApproved && effectivePermissions.has(perm));

  const retryProfileProvision = async () => {
    if (!firebaseUser) return;
    setProfileError(null);
    try {
      await provisionUserProfileIfMissing(firebaseUser);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'بازیابی پروفایل ناموفق بود.');
    }
  };

  const refreshUserSession = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setFirebaseUser({ ...auth.currentUser });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        staffProfile,
        profileError,
        retryProfileProvision,
        privateInfo,
        currentRole,
        permissionOverride,
        systemSettings,
        effectivePermissions,
        isFounder,
        isApproved,
        hasPermission,
        refreshUserSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
