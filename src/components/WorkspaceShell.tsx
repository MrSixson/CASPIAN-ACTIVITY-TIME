import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BellRing,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  History,
  Key,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  PlusCircle,
  Settings,
  Shield,
  Sliders,
  Ticket as TicketIcon,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCaspianData } from '../hooks/useCaspianData';
import { logoutAccount } from '../services/authService';
import { markNotificationRead } from '../services/caspianService';
import { HIGH_MANAGEMENT_RANK_IDS, type NotificationItem, type PermissionKey } from '../types/caspian';
import {
  getDesktopNotificationPermission,
  registerNotificationWorker,
  requestWindowsNotificationPermission,
  showWindowsDesktopNotification,
  type DesktopPermissionState,
} from '../utils/desktopNotifications';
import { formatTehranDateTime } from '../utils/tehranDate';
import { CaspianLogo } from './CaspianLogo';
import { StaffAvatar } from './CaspianUI';

import { StaffOverviewView } from '../views/staff/StaffOverviewView';
import { MyActivityView } from '../views/staff/MyActivityView';
import { ActivityHistoryView } from '../views/staff/ActivityHistoryView';
import { AccountSettingsView, MyProfileView } from '../views/staff/ProfileAndSettingsViews';
import { InternalChatView } from '../views/shared/InternalChatView';
import { MeetingsView } from '../views/shared/MeetingsView';
import { DocumentsView } from '../views/shared/DocumentsView';
import { AnnouncementsView, NotificationsView } from '../views/shared/AnnouncementsView';
import {
  MemberOnboardingView,
  MyTicketsView,
  TicketManagementView,
} from '../views/shared/TicketsView';
import { ManagementOverviewView } from '../views/management/ManagementOverviewView';
import { StaffProfilesView } from '../views/management/StaffProfilesView';
import {
  AccountApprovalsView,
  StaffDirectoryView,
} from '../views/management/StaffDirectoryAndApprovalsView';
import {
  ActivityMonitoringView,
  ActivityVerificationView,
} from '../views/management/ActivityVerificationAndMonitoringView';
import {
  DepartmentManagementView,
  PermissionManagementView,
  RankManagementView,
} from '../views/management/RbacAndDepartmentViews';
import {
  AnnouncementManagementView,
  AuditLogsView,
  DocumentManagementView,
  MeetingManagementView,
  SystemSettingsView,
} from '../views/management/ManagementOpsViews';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiredPerms?: PermissionKey[];
  founderOnly?: boolean;
  memberOnly?: boolean;
  staffRankedOnly?: boolean;
}

const STAFF_NAV: NavItem[] = [
  { id: 'member_onboarding', label: 'درخواست ثبت رنک (الزامی)', icon: Award, memberOnly: true },
  { id: 'overview', label: 'نمای کلی', icon: LayoutDashboard, staffRankedOnly: true },
  { id: 'my_activity', label: 'ثبت فعالیت من', icon: PlusCircle, staffRankedOnly: true },
  { id: 'activity_history', label: 'تاریخچه فعالیت‌ها', icon: History, staffRankedOnly: true },
  { id: 'tickets', label: 'تیکت‌ها و پشتیبانی', icon: TicketIcon },
  { id: 'chat', label: 'ارتباطات داخلی', icon: MessageSquare, staffRankedOnly: true },
  { id: 'meetings', label: 'جلسات', icon: CalendarDays, staffRankedOnly: true },
  { id: 'documents', label: 'اسناد رسمی', icon: FileText, staffRankedOnly: true },
  { id: 'announcements', label: 'اطلاعیه‌ها', icon: Megaphone },
  { id: 'notifications', label: 'اعلان‌ها', icon: Bell },
  { id: 'profile', label: 'پروفایل من', icon: User },
  { id: 'settings', label: 'تنظیمات حساب', icon: Settings },
];

const MGMT_NAV: NavItem[] = [
  {
    id: 'mgmt_overview',
    label: 'داشبورد مدیریتی',
    icon: BarChart3,
    requiredPerms: ['activity_management', 'staff_management', 'account_management'],
  },
  {
    id: 'mgmt_tickets',
    label: 'مدیریت تیکت‌ها و رنک',
    icon: ClipboardList,
    requiredPerms: ['ticket_management'],
  },
  {
    id: 'mgmt_directory',
    label: 'دایرکتوری کادر',
    icon: Users,
    requiredPerms: ['staff_management', 'account_management'],
  },
  {
    id: 'mgmt_profiles',
    label: 'پروفایل اعضا',
    icon: User,
    requiredPerms: ['staff_management', 'account_management'],
  },
  {
    id: 'mgmt_approvals',
    label: 'تأیید حساب‌ها',
    icon: UserCheck,
    requiredPerms: ['account_management'],
  },
  {
    id: 'mgmt_verification',
    label: 'تأیید و رد فعالیت‌ها',
    icon: CheckCircle2,
    founderOnly: true,
    requiredPerms: ['founder_verification'],
  },
  {
    id: 'mgmt_monitoring',
    label: 'پایش و کسری ساعت',
    icon: Activity,
    requiredPerms: ['activity_management'],
  },
  {
    id: 'mgmt_ranks',
    label: 'مدیریت رنک‌ها',
    icon: Award,
    founderOnly: true,
    requiredPerms: ['system_configuration'],
  },
  {
    id: 'mgmt_permissions',
    label: 'مدیریت دسترسی‌ها',
    icon: Key,
    founderOnly: true,
    requiredPerms: ['system_configuration'],
  },
  {
    id: 'mgmt_departments',
    label: 'مدیریت دپارتمان‌ها',
    icon: Building2,
    requiredPerms: ['staff_management'],
  },
  {
    id: 'mgmt_meetings',
    label: 'مدیریت جلسات',
    icon: Clock,
    requiredPerms: ['meeting_management'],
  },
  {
    id: 'mgmt_documents',
    label: 'مدیریت اسناد PDF',
    icon: FileText,
    requiredPerms: ['document_management'],
  },
  {
    id: 'mgmt_announcements',
    label: 'مدیریت اطلاعیه‌ها',
    icon: Megaphone,
    requiredPerms: ['announcement_management'],
  },
  {
    id: 'mgmt_audit',
    label: 'لاگ‌های ممیزی',
    icon: Shield,
    requiredPerms: ['audit_logs'],
  },
  {
    id: 'mgmt_settings',
    label: 'تنظیمات سامانه',
    icon: Sliders,
    founderOnly: true,
    requiredPerms: ['system_configuration'],
  },
];

export const WorkspaceShell: React.FC = () => {
  const { staffProfile, privateInfo, currentRole, isFounder, hasPermission } = useAuth();
  const data = useCaspianData();
  const isMemberOnly = !isFounder && staffProfile?.rankId === 'member';
  const isHighRank = isFounder || HIGH_MANAGEMENT_RANK_IDS.some((rankId) => rankId === staffProfile?.rankId);
  const [activePage, setActivePage] = useState(isMemberOnly ? 'member_onboarding' : 'overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [desktopPerm, setDesktopPerm] = useState<DesktopPermissionState>(() =>
    getDesktopNotificationPermission(),
  );
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [liveToast, setLiveToast] = useState<NotificationItem | null>(null);

  const notifInitializedRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isHighRank && activePage === 'notifications') {
      setActivePage('announcements');
      setNotifDropdownOpen(false);
    }
    if (isMemberOnly && ['overview', 'my_activity', 'activity_history', 'chat', 'meetings', 'documents'].includes(activePage)) {
      setActivePage('member_onboarding');
    } else if (!isMemberOnly && activePage === 'member_onboarding') {
      setActivePage('overview');
    }
  }, [isMemberOnly, isHighRank, activePage]);

  // Register Service Worker & handle notification click focus from Windows Action Center
  useEffect(() => {
    if (desktopPerm === 'granted') {
      void registerNotificationWorker();
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const handler = (event: MessageEvent) => {
        if (event.data?.type === 'CASPIAN_OPEN_NOTIFICATIONS') {
          setActivePage(isHighRank ? 'notifications' : 'announcements');
        }
      };
      navigator.serviceWorker.addEventListener('message', handler);
      return () => navigator.serviceWorker.removeEventListener('message', handler);
    }
    return undefined;
  }, [desktopPerm]);

  // Real-time Windows Desktop Notification + In-App Live Toast on new unread notifications
  useEffect(() => {
    if (data.loadingData) return;

    if (!notifInitializedRef.current) {
      data.notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
      notifInitializedRef.current = true;
      return;
    }

    const incomingNew = data.notifications.filter(
      (n) => !n.isRead && !seenNotifIdsRef.current.has(n.id),
    );
    data.notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));

    if (incomingNew.length === 0) return;

    const latest = incomingNew[0];
    setLiveToast(latest);
    const timer = window.setTimeout(() => {
      setLiveToast((curr) => (curr?.id === latest.id ? null : curr));
    }, 7000);

    if (privateInfo?.notifyDesktop !== false) {
      for (const n of incomingNew.slice(0, 3)) {
        void showWindowsDesktopNotification({
          id: n.id,
          title: n.title,
          body: n.message,
          onClick: () => {
            if (!n.isRead) void markNotificationRead(n.id);
            setActivePage(isHighRank ? 'notifications' : 'announcements');
          },
        });
      }
    }

    return () => window.clearTimeout(timer);
  }, [data.notifications, data.loadingData, privateInfo?.notifyDesktop]);

  const handleEnableDesktopNotifs = async () => {
    const result = await requestWindowsNotificationPermission();
    setDesktopPerm(result);
    if (result === 'granted') {
      setBannerDismissed(true);
    }
  };

  const visibleStaffNav = useMemo(() => {
    return STAFF_NAV.filter((item) => {
      if (item.memberOnly) return isMemberOnly;
      if (item.staffRankedOnly) return !isMemberOnly;
      if (item.id === 'notifications') return isHighRank;
      return true;
    });
  }, [isMemberOnly, isHighRank]);

  const visibleMgmtNav = useMemo(() => {
    if (isMemberOnly) return [];
    return MGMT_NAV.filter((item) => {
      if (isFounder) return true;
      if (item.founderOnly) return false;
      if (!item.requiredPerms || item.requiredPerms.length === 0) return true;
      return item.requiredPerms.some((p) => hasPermission(p));
    });
  }, [isMemberOnly, isFounder, hasPermission]);

  const unreadNotifications = useMemo(
    () => data.notifications.filter((n) => !n.isRead),
    [data.notifications],
  );

  const pendingAccountsCount = useMemo(
    () => data.users.filter((u) => u.status === 'PENDING').length,
    [data.users],
  );

  const pendingReportsCount = useMemo(
    () => data.reports.filter((r) => r.status === 'PENDING' || r.status === 'UNDER_REVIEW').length,
    [data.reports],
  );

  const openTicketsCount = useMemo(
    () => data.tickets.filter((t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS').length,
    [data.tickets],
  );

  const navigate = (pageId: string) => {
    setActivePage(pageId);
    setMobileMenuOpen(false);
    setNotifDropdownOpen(false);
  };

  const currentNavLabel =
    [...STAFF_NAV, ...MGMT_NAV].find((n) => n.id === activePage)?.label ||
    (isMemberOnly ? 'درخواست ثبت رنک (الزامی)' : 'نمای کلی');

  const renderPage = () => {
    if (isMemberOnly) {
      switch (activePage) {
        case 'tickets':
          return <MyTicketsView data={data} />;
        case 'announcements':
          return <AnnouncementsView data={data} />;
        case 'notifications':
          return isHighRank ? <NotificationsView data={data} /> : <AnnouncementsView data={data} />;
        case 'profile':
          return <MyProfileView data={data} />;
        case 'settings':
          return <AccountSettingsView />;
        case 'member_onboarding':
        default:
          return <MemberOnboardingView data={data} onNavigate={navigate} />;
      }
    }

    switch (activePage) {
      case 'overview':
        return <StaffOverviewView data={data} onNavigate={navigate} />;
      case 'my_activity':
        return <MyActivityView data={data} onNavigate={navigate} />;
      case 'activity_history':
        return <ActivityHistoryView data={data} />;
      case 'tickets':
        return <MyTicketsView data={data} />;
      case 'chat':
        return <InternalChatView data={data} />;
      case 'meetings':
        return <MeetingsView data={data} />;
      case 'documents':
        return <DocumentsView data={data} />;
      case 'announcements':
        return <AnnouncementsView data={data} />;
      case 'notifications':
        return isHighRank ? <NotificationsView data={data} /> : <AnnouncementsView data={data} />;
      case 'profile':
        return <MyProfileView data={data} />;
      case 'settings':
        return <AccountSettingsView />;
      case 'mgmt_overview':
        return <ManagementOverviewView data={data} onNavigate={navigate} />;
      case 'mgmt_tickets':
        return <TicketManagementView data={data} />;
      case 'mgmt_directory':
        return <StaffDirectoryView data={data} />;
      case 'mgmt_profiles':
        return <StaffProfilesView data={data} />;
      case 'mgmt_approvals':
        return <AccountApprovalsView data={data} />;
      case 'mgmt_verification':
        return <ActivityVerificationView data={data} />;
      case 'mgmt_monitoring':
        return <ActivityMonitoringView data={data} />;
      case 'mgmt_ranks':
        return <RankManagementView data={data} />;
      case 'mgmt_permissions':
        return <PermissionManagementView data={data} />;
      case 'mgmt_departments':
        return <DepartmentManagementView data={data} />;
      case 'mgmt_meetings':
        return <MeetingManagementView data={data} />;
      case 'mgmt_documents':
        return <DocumentManagementView data={data} />;
      case 'mgmt_announcements':
        return <AnnouncementManagementView data={data} />;
      case 'mgmt_audit':
        return <AuditLogsView />;
      case 'mgmt_settings':
        return <SystemSettingsView />;
      default:
        return <StaffOverviewView data={data} onNavigate={navigate} />;
    }
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CaspianLogo size="sm" />
          <div>
            <div className="font-display-en text-xs font-bold tracking-wider text-white">
              CASPIAN
            </div>
            <div className="font-display-en text-[10px] tracking-widest text-[#F4C96B]">
              ACTIVITY TIME
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#9AA4B2] hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-6">
        <div className="space-y-1">
          <div className="px-3 pb-1 text-[11px] font-semibold text-[#9AA4B2]">
            {isMemberOnly ? 'راهنمای عضو جدید (Member)' : 'میز کار کادر'}
          </div>
          {visibleStaffNav.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs transition whitespace-nowrap ${
                  active
                    ? 'bg-[#F4C96B]/15 text-[#F4C96B] font-bold border border-[#F4C96B]/35'
                    : 'text-[#9AA4B2] hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadNotifications.length > 0 && (
                  <span className="font-mono-tabular text-[11px] text-[#F4C96B]">
                    {unreadNotifications.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {visibleMgmtNav.length > 0 && (
          <div className="space-y-1 pt-3 border-t border-white/10">
            <div className="px-3 pb-1 text-[11px] font-semibold text-[#287BFF]">
              کنسول مدیریت
            </div>
            {visibleMgmtNav.map((item) => {
              const active = activePage === item.id;
              const badgeCount =
                item.id === 'mgmt_approvals'
                  ? pendingAccountsCount
                  : item.id === 'mgmt_verification'
                    ? pendingReportsCount
                    : item.id === 'mgmt_tickets'
                      ? openTicketsCount
                      : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs transition whitespace-nowrap ${
                    active
                      ? 'bg-[#287BFF]/20 text-white font-bold border border-[#287BFF]/45'
                      : 'text-[#9AA4B2] hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <item.icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span className="font-mono-tabular text-[11px] text-[#F4C96B]">{badgeCount}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="flex items-center gap-3">
          <StaffAvatar
            photoURL={staffProfile?.photoURL}
            name={staffProfile?.firstName || 'Staff'}
            isFounder={isFounder}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">
              {staffProfile?.firstName} {staffProfile?.lastName}
            </div>
            {isFounder && (
              <div className="text-[10px] text-[#F4C96B] font-semibold truncate">Site Founder</div>
            )}
            <div className="text-[11px] text-white/80 truncate">
              رنک سازمانی: {currentRole?.nameFa || staffProfile?.rankId}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logoutAccount()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-xs font-semibold text-red-300 transition"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>خروج از سامانه</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#070B12] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 bg-[#0B1220]/95 border-l border-white/10 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25 }}
              className="relative z-10 w-72 bg-[#0B1220] border-l border-white/10 h-full"
            >
              {SidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 px-4 md:px-7 bg-[#070B12]/90 backdrop-blur-xl border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white"
              aria-label="باز کردن منو"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs truncate">
              <span className="text-[#9AA4B2] hidden sm:inline">Caspian Activity Time</span>
              <span className="text-[#9AA4B2] hidden sm:inline">/</span>
              <span className="font-bold text-white truncate">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Full notification center is reserved for high-management ranks. */}
            {isHighRank && <div className="relative">
              <button
                type="button"
                onClick={() => setNotifDropdownOpen((v) => !v)}
                className="relative p-2.5 rounded-xl bg-[#0B1220] border border-white/10 hover:border-[#F4C96B]/45 text-white transition"
                aria-label="اعلان‌ها"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F4C96B] text-[#070B12] text-[10px] font-bold flex items-center justify-center font-mono-tabular">
                    {unreadNotifications.length}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.18 }}
                    className="absolute left-0 mt-2 w-80 sm:w-96 caspian-surface caspian-gold-ring rounded-2xl p-4 shadow-2xl z-50 space-y-3"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                      <span className="text-xs font-bold text-white">
                        اعلان‌های اخیر ({unreadNotifications.length} خوانده‌نشده)
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('notifications')}
                        className="text-[11px] text-[#287BFF] hover:text-[#F4C96B]"
                      >
                        مرکز اعلان‌ها
                      </button>
                    </div>
                    {desktopPerm === 'default' && (
                      <button
                        type="button"
                        onClick={handleEnableDesktopNotifs}
                        className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#287BFF]/15 hover:bg-[#287BFF]/25 border border-[#287BFF]/35 text-[11px] font-semibold text-white transition"
                      >
                        <BellRing className="w-3.5 h-3.5 text-[#F4C96B]" />
                        <span>فعال‌سازی نمایش اعلان در ویندوز</span>
                      </button>
                    )}
                    <div className="max-h-72 overflow-y-auto space-y-2">
                      {data.notifications.length === 0 ? (
                        <p className="text-xs text-[#9AA4B2] py-4 text-center">اعلانی موجود نیست.</p>
                      ) : (
                        data.notifications.slice(0, 6).map((n) => {
                          const dt = formatTehranDateTime(n.createdAt);
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (!n.isRead) markNotificationRead(n.id);
                                navigate('notifications');
                              }}
                              className={`w-full text-right p-2.5 rounded-xl border transition ${
                                n.isRead
                                  ? 'bg-white/[0.02] border-white/5 opacity-70'
                                  : 'bg-[#F4C96B]/10 border-[#F4C96B]/30'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-white">
                                <span className="truncate">{n.title}</span>
                                <span className="text-[10px] font-mono-tabular text-[#9AA4B2] shrink-0">
                                  {dt.time}
                                </span>
                              </div>
                              <p className="text-[11px] text-[#9AA4B2] line-clamp-2 mt-1">
                                {n.message}
                              </p>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>}

            {isMemberOnly ? (
              <button
                type="button"
                onClick={() => navigate('member_onboarding')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition whitespace-nowrap"
              >
                <TicketIcon className="w-3.5 h-3.5" />
                <span>درخواست ثبت رنک</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('my_activity')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition whitespace-nowrap"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>ثبت فعالیت</span>
              </button>
            )}
          </div>
        </header>

        {/* Windows Desktop Notification Opt-in Banner */}
        {desktopPerm === 'default' && !bannerDismissed && privateInfo?.notifyDesktop !== false && (
          <div className="mx-4 md:mx-7 mt-4 p-3.5 rounded-2xl bg-[#287BFF]/10 border border-[#287BFF]/35 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-white">
              <BellRing className="w-4 h-4 text-[#F4C96B] shrink-0" />
              <span>
                برای دریافت فوری اعلان‌های تأیید/رد فعالیت، تیکت و جلسات روی{' '}
                <strong className="text-[#F4C96B]">دسکتاپ ویندوز</strong>، دسترسی اعلان مرورگر را فعال کنید.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleEnableDesktopNotifs}
                className="px-3.5 py-1.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition"
              >
                فعال‌سازی اعلان ویندوز
              </button>
              <button
                type="button"
                onClick={() => setBannerDismissed(true)}
                className="p-1.5 rounded-lg text-[#9AA4B2] hover:text-white"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Page Viewport */}
        <main className="flex-1 p-4 md:p-7 max-w-[1440px] w-full mx-auto perspective-1600">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10, rotateX: 2 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Live Floating Toast Notification */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            className="fixed bottom-5 left-5 z-50 w-80 sm:w-96 caspian-surface caspian-gold-ring rounded-2xl p-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!liveToast.isRead) void markNotificationRead(liveToast.id);
                  setLiveToast(null);
                  if (isHighRank) navigate('notifications');
                  else navigate('announcements');
                }}
                className="flex items-start gap-3 text-right flex-1 min-w-0"
              >
                <div className="p-2 rounded-xl bg-[#F4C96B]/15 text-[#F4C96B] shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-bold text-white truncate">{liveToast.title}</div>
                  <p className="text-[11px] text-[#9AA4B2] line-clamp-2 leading-relaxed">
                    {liveToast.message}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setLiveToast(null)}
                className="p-1 text-[#9AA4B2] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
