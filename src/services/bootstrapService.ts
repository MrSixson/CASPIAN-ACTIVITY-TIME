import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_DEPARTMENTS_SEED,
  DEFAULT_RANKS_SEED,
  PERMISSION_CATALOG,
} from '../types/caspian';

let bootstrapChecked = false;
let inFlightBootstrap: Promise<void> | null = null;

export async function ensureSystemBootstrapped(founderUid: string): Promise<void> {
  if (bootstrapChecked) return;
  if (inFlightBootstrap) return inFlightBootstrap;

  inFlightBootstrap = runBootstrap(founderUid).finally(() => {
    inFlightBootstrap = null;
  });
  return inFlightBootstrap;
}

async function runBootstrap(founderUid: string): Promise<void> {
  let needsInitialBootstrap = false;
  try {
    const settingsRef = doc(db, 'system_settings', 'config');
    const secretRef = doc(db, 'system_secrets', 'invitation');
    const [settingsSnap, rolesSnap, mgmtChannelSnap, secretSnap] = await Promise.all([
      getDoc(settingsRef),
      getDocs(collection(db, 'roles')),
      getDoc(doc(db, 'chat_channels', 'management')),
      getDoc(secretRef),
    ]);

    // One-time migration: move any legacy invitation value out of the staff-
    // readable settings document into the Founder-only secrets collection.
    if (settingsSnap.exists() && 'defaultInvitationCode' in settingsSnap.data()) {
      const legacyCode = settingsSnap.data().defaultInvitationCode;
      const migrationBatch = writeBatch(db);
      if (!secretSnap.exists() && typeof legacyCode === 'string' && legacyCode.length > 0) {
        migrationBatch.set(secretRef, {
          id: 'invitation',
          code: legacyCode.slice(0, 64),
          updatedBy: founderUid,
          updatedAt: serverTimestamp(),
        });
      }
      migrationBatch.update(settingsRef, {
        defaultInvitationCode: deleteField(),
        updatedBy: founderUid,
        updatedAt: serverTimestamp(),
      });
      await migrationBatch.commit();
    }

    const existingRoles = new Map<string, Record<string, unknown>>(
      rolesSnap.docs.map((d) => [d.id, d.data() as Record<string, unknown>]),
    );

    needsInitialBootstrap = !settingsSnap.exists();

    const needsRankCatalogSync =
      needsInitialBootstrap ||
      DEFAULT_RANKS_SEED.some((rank) => !existingRoles.has(rank.id)) ||
      !(Array.isArray(existingRoles.get('manager')?.permissions) &&
        (existingRoles.get('manager')?.permissions as string[]).includes('ticket_management')) ||
      !(Array.isArray(existingRoles.get('founder')?.permissions) &&
        (existingRoles.get('founder')?.permissions as string[]).includes('ticket_management'));

    if (!needsRankCatalogSync) {
      bootstrapChecked = true;
      return;
    }

    const batch = writeBatch(db);
    const now = serverTimestamp();

    if (needsInitialBootstrap) {
      batch.set(settingsRef, {
        id: 'config',
        dailyRequiredMinutes: 180,
        weeklyRequiredMinutes: 1260,
        timezone: 'Asia/Tehran',
        requireInvitationCode: false,
        autoReminderMinutes: 30,
        updatedBy: founderUid,
        updatedAt: now,
      });
    }

    for (const rank of DEFAULT_RANKS_SEED) {
      const roleRef = doc(db, 'roles', rank.id);
      const existingRole = existingRoles.get(rank.id);
      if (existingRole) {
        // Preserve original createdAt to satisfy firestore.rules immutability check
        if (existingRole.createdAt) {
          batch.set(roleRef, {
            id: rank.id,
            name: rank.name,
            nameFa: rank.nameFa,
            priority: rank.priority,
            isSystem: true,
            color: rank.color,
            permissions: rank.permissions,
            createdAt: existingRole.createdAt,
            updatedAt: now,
          });
        } else {
          batch.update(roleRef, {
            name: rank.name,
            nameFa: rank.nameFa,
            priority: rank.priority,
            isSystem: true,
            color: rank.color,
            permissions: rank.permissions,
            updatedAt: now,
          });
        }
      } else {
        batch.set(roleRef, {
          id: rank.id,
          name: rank.name,
          nameFa: rank.nameFa,
          priority: rank.priority,
          isSystem: true,
          color: rank.color,
          permissions: rank.permissions,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    for (const perm of PERMISSION_CATALOG) {
      batch.set(doc(db, 'permissions', perm.id), {
        id: perm.id,
        category: perm.category,
        labelFa: perm.labelFa,
        descriptionFa: perm.descriptionFa,
      });
    }

    if (needsInitialBootstrap) {
      for (const dept of DEFAULT_DEPARTMENTS_SEED) {
        batch.set(doc(db, 'departments', dept.id), {
          id: dept.id,
          name: dept.name,
          nameFa: dept.nameFa,
          description: dept.description,
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    const defaultChannels = [
      {
        id: 'general-staff',
        name: 'General Staff',
        nameFa: 'عمومی کادر (General Staff)',
        description: 'کانال رسمی گفتگوی تمامی اعضای دارای رنک کادر کاسپین',
        channelType: 'PUBLIC_STAFF',
        allowedRankIds: [],
        participantIds: [],
      },
      {
        id: 'management',
        name: 'Management',
        nameFa: 'مدیریت (High Rank)',
        description: 'اتاق هماهنگی Caspian Founder، Owner، Manager و Supervisor',
        channelType: 'MANAGEMENT',
        allowedRankIds: ['founder', 'owner', 'manager', 'supervisor'],
        participantIds: [],
      },
      {
        id: 'administration',
        name: 'Administration',
        nameFa: 'تیم ادمین‌ها و ناظران',
        description: 'هماهنگی تیم ادمین‌ها، ناظران و مدیریت',
        channelType: 'ADMINISTRATION',
        allowedRankIds: [
          'founder',
          'owner',
          'manager',
          'supervisor',
          'administrator',
          'moderator',
          'head_admin',
          'senior_admin',
          'admin',
          'trial_admin',
        ],
        participantIds: [],
      },
      {
        id: 'developers',
        name: 'Development Team',
        nameFa: 'تیم توسعه و فنی (Developers)',
        description: 'کانال هماهنگی برنامه‌نویسان و مدیریت فنی سرور',
        channelType: 'MEDIA',
        allowedRankIds: ['founder', 'owner', 'manager', 'supervisor', 'advanced_developer', 'junior_developer'],
        participantIds: [],
      },
    ];

    if (needsInitialBootstrap) {
      for (const ch of defaultChannels) {
        batch.set(doc(db, 'chat_channels', ch.id), {
          ...ch,
          createdBy: founderUid,
          createdAt: now,
          updatedAt: now,
        });
      }
    } else if (mgmtChannelSnap.exists()) {
      const allowed = (mgmtChannelSnap.data()?.allowedRankIds as string[] | undefined) ?? [];
      if (!allowed.includes('owner')) {
        batch.update(doc(db, 'chat_channels', 'management'), {
          allowedRankIds: ['founder', 'owner', 'manager', 'supervisor'],
          updatedAt: now,
        });
      }
    }

    await batch.commit();
    bootstrapChecked = true;
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      needsInitialBootstrap ? 'system_settings/config' : 'roles',
    );
  }
}
