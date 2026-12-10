import { useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { runPersonalActivityMonitoring } from '../services/caspianService';
import type {
  ActivityReport,
  ActivitySession,
  Announcement,
  ChatChannel,
  Department,
  Meeting,
  NotificationItem,
  OfficialDocument,
  Role,
  StaffUser,
  Ticket,
} from '../types/caspian';

export interface CaspianDataState {
  users: StaffUser[];
  roles: Role[];
  departments: Department[];
  reports: ActivityReport[];
  sessions: ActivitySession[];
  tickets: Ticket[];
  notifications: NotificationItem[];
  channels: ChatChannel[];
  meetings: Meeting[];
  documents: OfficialDocument[];
  announcements: Announcement[];
  loadingData: boolean;
}

export function useCaspianData(): CaspianDataState {
  const { authReady, firebaseUser, staffProfile, isApproved, isFounder, hasPermission, systemSettings } =
    useAuth();

  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [reports, setReports] = useState<ActivityReport[]>([]);
  const [sessions, setSessions] = useState<ActivitySession[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [documents, setDocuments] = useState<OfficialDocument[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [monitoringRan, setMonitoringRan] = useState(false);

  const uid = firebaseUser?.uid;
  const canViewAllReports =
    isFounder ||
    hasPermission('activity_management') ||
    hasPermission('founder_verification');
  const canManageTickets = isFounder || hasPermission('ticket_management');
  const canManageMeetings = isFounder || hasPermission('meeting_management');
  const canManageDocs = isFounder || hasPermission('document_management');
  const canManageAnnouncements = isFounder || hasPermission('announcement_management');
  const canManageChannels = isFounder || hasPermission('system_configuration');
  const userRankId = staffProfile?.rankId || 'member';
  const userDeptId = staffProfile?.departmentId || 'support';

  useEffect(() => {
    if (!authReady || !uid || !isApproved) {
      setLoadingData(false);
      return;
    }
    setLoadingData(true);

    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'users'), limit(200)),
        (snap) => {
          setUsers(snap.docs.map((d) => d.data() as StaffUser));
          setLoadingData(false);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'roles'), limit(50)),
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Role);
          list.sort((a, b) => b.priority - a.priority);
          setRoles(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'roles'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'departments'), limit(50)),
        (snap) => setDepartments(snap.docs.map((d) => d.data() as Department)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'departments'),
      ),
    );

    const reportsQuery = canViewAllReports
      ? query(collection(db, 'activity_reports'), orderBy('createdAt', 'desc'), limit(250))
      : query(
          collection(db, 'activity_reports'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(150),
        );

    unsubs.push(
      onSnapshot(
        reportsQuery,
        (snap) => setReports(snap.docs.map((d) => d.data() as ActivityReport)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'activity_reports'),
      ),
    );

    const sessionsQuery = canViewAllReports
      ? query(collection(db, 'activity_sessions'), orderBy('createdAt', 'desc'), limit(300))
      : query(
          collection(db, 'activity_sessions'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(100),
        );
    unsubs.push(
      onSnapshot(
        sessionsQuery,
        (snap) => setSessions(snap.docs.map((d) => d.data() as ActivitySession)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'activity_sessions'),
      ),
    );

    const ticketsQuery = canManageTickets
      ? query(collection(db, 'tickets'), orderBy('updatedAt', 'desc'), limit(200))
      : query(
          collection(db, 'tickets'),
          where('userId', '==', uid),
          orderBy('updatedAt', 'desc'),
          limit(60),
        );

    unsubs.push(
      onSnapshot(
        ticketsQuery,
        (snap) => setTickets(snap.docs.map((d) => d.data() as Ticket)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'tickets'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'notifications'),
          where('userId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(60),
        ),
        (snap) => setNotifications(snap.docs.map((d) => d.data() as NotificationItem)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
      ),
    );

    const channelsQuery = canManageChannels
      ? query(collection(db, 'chat_channels'), limit(50))
      : query(collection(db, 'chat_channels'), where('channelType', '==', 'PUBLIC_STAFF'), limit(30));

    // Also subscribe to rank-accessible channels cleanly via client-safe queries
    if (canManageChannels) {
      unsubs.push(
        onSnapshot(
          channelsQuery,
          (snap) => setChannels(snap.docs.map((d) => d.data() as ChatChannel)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'chat_channels'),
        ),
      );
    } else {
      const mergedMap = new Map<string, ChatChannel>();
      const flushChannels = () => setChannels(Array.from(mergedMap.values()));

      unsubs.push(
        onSnapshot(
          query(collection(db, 'chat_channels'), where('channelType', '==', 'PUBLIC_STAFF'), limit(20)),
          (snap) => {
            snap.docs.forEach((d) => mergedMap.set(d.id, d.data() as ChatChannel));
            flushChannels();
          },
          () => {},
        ),
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'chat_channels'),
            where('allowedRankIds', 'array-contains', userRankId),
            limit(20),
          ),
          (snap) => {
            snap.docs.forEach((d) => mergedMap.set(d.id, d.data() as ChatChannel));
            flushChannels();
          },
          () => {},
        ),
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'chat_channels'),
            where('participantIds', 'array-contains', uid),
            limit(20),
          ),
          (snap) => {
            snap.docs.forEach((d) => mergedMap.set(d.id, d.data() as ChatChannel));
            flushChannels();
          },
          () => {},
        ),
      );
      unsubs.push(
        onSnapshot(
          query(
            collection(db, 'chat_channels'),
            where('allowedDepartmentId', '==', userDeptId),
            limit(10),
          ),
          (snap) => {
            snap.docs.forEach((d) => mergedMap.set(d.id, d.data() as ChatChannel));
            flushChannels();
          },
          () => {},
        ),
      );
    }

    const meetingsQuery = canManageMeetings
      ? query(collection(db, 'meetings'), limit(80))
      : query(collection(db, 'meetings'), where('participantIds', 'array-contains', uid), limit(60));

    unsubs.push(
      onSnapshot(
        meetingsQuery,
        (snap) => {
          const list = snap.docs.map((d) => d.data() as Meeting);
          list.sort((a, b) => b.dateGregorian.localeCompare(a.dateGregorian));
          setMeetings(list);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'meetings'),
      ),
    );

    const docsQuery = canManageDocs
      ? query(collection(db, 'documents'), limit(100))
      : query(collection(db, 'documents'), where('allowedRankIds', 'array-contains', userRankId), limit(60));

    if (canManageDocs) {
      unsubs.push(
        onSnapshot(
          docsQuery,
          (snap) => setDocuments(snap.docs.map((d) => d.data() as OfficialDocument)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'documents'),
        ),
      );
    } else {
      const docMap = new Map<string, OfficialDocument>();
      const flushDocs = () => setDocuments(Array.from(docMap.values()));
      unsubs.push(
        onSnapshot(
          query(collection(db, 'documents'), where('allowedRankIds', '==', []), limit(60)),
          (snap) => {
            snap.docs.forEach((d) => docMap.set(d.id, d.data() as OfficialDocument));
            flushDocs();
          },
          () => {},
        ),
      );
      unsubs.push(
        onSnapshot(
          docsQuery,
          (snap) => {
            snap.docs.forEach((d) => docMap.set(d.id, d.data() as OfficialDocument));
            flushDocs();
          },
          () => {},
        ),
      );
    }

    if (canManageAnnouncements) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'announcements'), limit(80)),
          (snap) => setAnnouncements(snap.docs.map((d) => d.data() as Announcement)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'announcements'),
        ),
      );
    } else {
      const annMap = new Map<string, Announcement>();
      const flushAnn = () => setAnnouncements(Array.from(annMap.values()));
      unsubs.push(
        onSnapshot(
          query(collection(db, 'announcements'), where('targetAudience', '==', 'ALL_STAFF'), limit(40)),
          (snap) => {
            snap.docs.forEach((d) => annMap.set(d.id, d.data() as Announcement));
            flushAnn();
          },
          () => {},
        ),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'announcements'), where('targetDepartmentId', '==', userDeptId), limit(20)),
          (snap) => {
            snap.docs.forEach((d) => annMap.set(d.id, d.data() as Announcement));
            flushAnn();
          },
          () => {},
        ),
      );
      if (['founder', 'owner', 'manager', 'supervisor'].includes(userRankId)) {
        unsubs.push(
          onSnapshot(
            query(collection(db, 'announcements'), where('targetAudience', '==', 'MANAGEMENT'), limit(20)),
            (snap) => {
              snap.docs.forEach((d) => annMap.set(d.id, d.data() as Announcement));
              flushAnn();
            },
            () => {},
          ),
        );
      }
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [
    authReady,
    uid,
    isApproved,
    canViewAllReports,
    canManageTickets,
    canManageMeetings,
    canManageDocs,
    canManageAnnouncements,
    canManageChannels,
    userRankId,
    userDeptId,
  ]);

  // Automatic daily activity monitoring check (Asia/Tehran, deduplicated)
  useEffect(() => {
    if (!authReady || !isApproved || !staffProfile || monitoringRan || loadingData) return;
    if (staffProfile.rankId === 'member') return;
    setMonitoringRan(true);
    runPersonalActivityMonitoring({
      user: staffProfile,
      reports,
      dailyRequiredMinutes: systemSettings?.dailyRequiredMinutes ?? 180,
    });
  }, [authReady, isApproved, staffProfile, reports, systemSettings, monitoringRan, loadingData]);

  return {
    users,
    roles,
    departments,
    reports,
    sessions,
    tickets,
    notifications,
    channels,
    meetings,
    documents,
    announcements,
    loadingData,
  };
}
