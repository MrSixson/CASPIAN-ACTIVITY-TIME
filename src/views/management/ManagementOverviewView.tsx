import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Award, CalendarClock, CheckCircle2, Clock, ShieldAlert, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import type { ActivityStatus } from '../../types/caspian';
import {
  calculateWeeklyProgress,
  formatMinutesToHoursText,
  getTehranTodayGregorian,
  getTehranWeekRange,
  toJalaliDate,
} from '../../utils/tehranDate';

export const ManagementOverviewView: React.FC<{
  data: CaspianDataState;
  onNavigate: (page: string) => void;
}> = ({ data, onNavigate }) => {
  const { systemSettings } = useAuth();
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [rankFilter, setRankFilter] = useState('ALL');
  const [userFilter, setUserFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ActivityStatus>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const weeklyReq = systemSettings?.weeklyRequiredMinutes ?? 1260;
  const today = getTehranTodayGregorian();
  const weekRange = getTehranWeekRange();

  const filteredUsers = useMemo(() => {
    return data.users.filter((u) => {
      if (deptFilter !== 'ALL' && u.departmentId !== deptFilter) return false;
      if (rankFilter !== 'ALL' && u.rankId !== rankFilter) return false;
      if (userFilter !== 'ALL' && u.uid !== userFilter) return false;
      return true;
    });
  }, [data.users, deptFilter, rankFilter, userFilter]);

  const filteredUserIds = useMemo(() => new Set(filteredUsers.map((u) => u.uid)), [filteredUsers]);

  const filteredReports = useMemo(() => {
    return data.reports.filter((r) => {
      if (!filteredUserIds.has(r.userId)) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (dateFrom && r.dateGregorian < dateFrom) return false;
      if (dateTo && r.dateGregorian > dateTo) return false;
      return true;
    });
  }, [data.reports, filteredUserIds, statusFilter, dateFrom, dateTo]);

  const kpis = useMemo(() => {
    const isCounted = (s: string) => s === 'APPROVED' || s === 'VERIFIED_BY_FOUNDER';
    const approvedMinutesSum = filteredReports
      .filter((r) => isCounted(r.status))
      .reduce((sum, r) => sum + r.durationMinutes, 0);

    const insufficientStaffCount = filteredUsers.filter((u) => {
      if (u.status !== 'APPROVED') return false;
      const mins = data.reports
        .filter(
          (r) =>
            r.userId === u.uid &&
            r.dateGregorian >= weekRange.weekStart &&
            r.dateGregorian <= weekRange.weekEnd &&
            isCounted(r.status),
        )
        .reduce((s, r) => s + r.durationMinutes, 0);
      return !calculateWeeklyProgress(mins, weeklyReq).isSufficient;
    }).length;

    return {
      totalStaff: filteredUsers.length,
      activeStaff: filteredUsers.filter((u) => u.status === 'APPROVED').length,
      pendingAccounts: filteredUsers.filter((u) => u.status === 'PENDING').length,
      suspendedAccounts: filteredUsers.filter((u) => u.status === 'SUSPENDED').length,
      pendingReports: filteredReports.filter(
        (r) => r.status === 'PENDING' || r.status === 'UNDER_REVIEW',
      ).length,
      approvedReports: filteredReports.filter((r) => r.status === 'APPROVED').length,
      rejectedReports: filteredReports.filter((r) => r.status === 'REJECTED').length,
      founderVerifiedReports: filteredReports.filter((r) => r.status === 'VERIFIED_BY_FOUNDER').length,
      totalApprovedHours: Number((approvedMinutesSum / 60).toFixed(1)),
      insufficientStaffCount,
      upcomingMeetings: data.meetings.filter(
        (m) => m.status === 'SCHEDULED' && m.dateGregorian >= today,
      ).length,
    };
  }, [filteredUsers, filteredReports, data.reports, data.meetings, weekRange, weeklyReq, today]);

  // Daily Activity Chart (Current Tehran Week)
  const dailySeries = useMemo(() => {
    const isCounted = (s: string) => s === 'APPROVED' || s === 'VERIFIED_BY_FOUNDER';
    return weekRange.days.map((day) => {
      const mins = filteredReports
        .filter((r) => r.dateGregorian === day && isCounted(r.status))
        .reduce((s, r) => s + r.durationMinutes, 0);
      return {
        label: toJalaliDate(day).slice(5),
        hours: Number((mins / 60).toFixed(1)),
      };
    });
  }, [weekRange.days, filteredReports]);

  // Department Performance Chart
  const deptSeries = useMemo(() => {
    const isCounted = (s: string) => s === 'APPROVED' || s === 'VERIFIED_BY_FOUNDER';
    return data.departments.map((d) => {
      const mins = filteredReports
        .filter((r) => r.departmentId === d.id && isCounted(r.status))
        .reduce((s, r) => s + r.durationMinutes, 0);
      return {
        name: d.nameFa,
        hours: Number((mins / 60).toFixed(1)),
      };
    });
  }, [data.departments, filteredReports]);

  // Top Staff Performance
  const staffSeries = useMemo(() => {
    const isCounted = (s: string) => s === 'APPROVED' || s === 'VERIFIED_BY_FOUNDER';
    return filteredUsers
      .filter((u) => u.status === 'APPROVED')
      .map((u) => {
        const mins = filteredReports
          .filter((r) => r.userId === u.uid && isCounted(r.status))
          .reduce((s, r) => s + r.durationMinutes, 0);
        return {
          name: `${u.firstName} ${u.lastName}`,
          hours: Number((mins / 60).toFixed(1)),
        };
      })
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 8);
  }, [filteredUsers, filteredReports]);

  // Status Distribution / Completion Rate
  const statusPie = useMemo(
    () => [
      { name: 'تأیید بنیان‌گذار', value: kpis.founderVerifiedReports, color: '#F4C96B' },
      { name: 'تأیید مدیریت', value: kpis.approvedReports, color: '#34D399' },
      { name: 'در صف بررسی', value: kpis.pendingReports, color: '#287BFF' },
      { name: 'ردشده', value: kpis.rejectedReports, color: '#F87171' },
    ],
    [kpis],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">مرکز فرماندهی و تحلیل مدیریتی</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            آمار زنده و لحظه‌ای مبتنی بر داده‌های واقعی پایگاه داده کاسپین
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('mgmt_approvals')}
            className="px-3.5 py-2 rounded-xl bg-[#F4C96B]/15 border border-[#F4C96B]/40 text-xs font-semibold text-[#F4C96B] hover:bg-[#F4C96B]/25 transition"
          >
            صف تأیید حساب ({kpis.pendingAccounts})
          </button>
          <button
            type="button"
            onClick={() => onNavigate('mgmt_verification')}
            className="px-3.5 py-2 rounded-xl bg-[#287BFF]/15 border border-[#287BFF]/40 text-xs font-semibold text-blue-200 hover:bg-[#287BFF]/25 transition"
          >
            بررسی فعالیت‌ها ({kpis.pendingReports})
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="caspian-surface rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">همه دپارتمان‌ها</option>
          {data.departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nameFa}
            </option>
          ))}
        </select>
        <select
          value={rankFilter}
          onChange={(e) => setRankFilter(e.target.value)}
          className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">همه رنک‌ها</option>
          {data.roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nameFa}
            </option>
          ))}
        </select>
        <select
          value={userFilter}
          onChange={(e) => setUserFilter(e.target.value)}
          className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">همه اعضای کادر</option>
          {data.users.map((u) => (
            <option key={u.uid} value={u.uid}>
              {u.firstName} {u.lastName}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ActivityStatus)}
          className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">همه وضعیت‌های گزارش</option>
          <option value="PENDING">PENDING</option>
          <option value="UNDER_REVIEW">UNDER_REVIEW</option>
          <option value="APPROVED">APPROVED</option>
          <option value="VERIFIED_BY_FOUNDER">VERIFIED_BY_FOUNDER</option>
          <option value="REJECTED">REJECTED</option>
        </select>
        <input
          type="date"
          dir="ltr"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          title="از تاریخ"
        />
        <input
          type="date"
          dir="ltr"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          title="تا تاریخ"
        />
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'کل کادر', val: kpis.totalStaff, icon: Users, cls: 'text-white' },
          { label: 'کادر فعال', val: kpis.activeStaff, icon: CheckCircle2, cls: 'text-emerald-400' },
          { label: 'در انتظار تأیید', val: kpis.pendingAccounts, icon: Clock, cls: 'text-[#F4C96B]' },
          { label: 'تعلیق‌شده', val: kpis.suspendedAccounts, icon: ShieldAlert, cls: 'text-red-400' },
          { label: 'ساعات تأییدشده', val: `${kpis.totalApprovedHours}h`, icon: Award, cls: 'text-[#F4C96B]' },
          { label: 'کادر دارای کسری', val: kpis.insufficientStaffCount, icon: CalendarClock, cls: 'text-[#287BFF]' },
        ].map((item) => (
          <div key={item.label} className="caspian-surface rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[#9AA4B2]">
              <span>{item.label}</span>
              <item.icon className={`w-3.5 h-3.5 ${item.cls}`} />
            </div>
            <div className={`text-xl font-bold font-mono-tabular ${item.cls}`}>{item.val}</div>
          </div>
        ))}
      </div>

      {/* Secondary Counts Row */}
      <div className="caspian-surface rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-4 text-xs text-[#9AA4B2]">
        <span>گزارش‌های در انتظار بررسی: <strong className="text-[#287BFF] font-mono-tabular">{kpis.pendingReports}</strong></span>
        <span>گزارش‌های تأیید مدیریت: <strong className="text-emerald-400 font-mono-tabular">{kpis.approvedReports}</strong></span>
        <span>تأیید بنیان‌گذار: <strong className="text-[#F4C96B] font-mono-tabular">{kpis.founderVerifiedReports}</strong></span>
        <span>گزارش‌های ردشده: <strong className="text-red-400 font-mono-tabular">{kpis.rejectedReports}</strong></span>
        <span>جلسات پیش‌رو: <strong className="text-white font-mono-tabular">{kpis.upcomingMeetings}</strong></span>
      </div>

      {/* Live activity intelligence */}
      {(() => {
        const counted = (status: string) => status === 'APPROVED' || status === 'VERIFIED_BY_FOUNDER';
        const openSessions = data.sessions.filter((session) => session.status === 'OPEN');
        const activeSessionUsers = new Set(openSessions.map((session) => session.userId));
        const weeklyActive = filteredUsers.filter((user) =>
          data.reports.some((report) =>
            report.userId === user.uid &&
            report.dateGregorian >= weekRange.weekStart &&
            report.dateGregorian <= weekRange.weekEnd &&
            counted(report.status),
          ),
        );
        const noActivity = filteredUsers.filter((user) =>
          user.status === 'APPROVED' &&
          !data.reports.some((report) =>
            report.userId === user.uid &&
            report.dateGregorian >= weekRange.weekStart &&
            report.dateGregorian <= weekRange.weekEnd &&
            counted(report.status),
          ),
        );
        const weeklyMinutes = filteredReports
          .filter((report) =>
            report.dateGregorian >= weekRange.weekStart &&
            report.dateGregorian <= weekRange.weekEnd &&
            counted(report.status),
          )
          .reduce((sum, report) => sum + report.durationMinutes, 0);
        const averageHours = weeklyActive.length
          ? (weeklyMinutes / weeklyActive.length / 60).toFixed(1)
          : '0.0';
        const liveCards = [
          { label: 'اعضای دارای نشست باز', value: activeSessionUsers.size, detail: `${openSessions.length} نشست باز ثبت‌شده`, color: 'text-emerald-400', icon: Activity },
          { label: 'اعضای فعال این هفته', value: weeklyActive.length, detail: 'حداقل یک گزارش تأییدشده', color: 'text-[#F4C96B]', icon: Users },
          { label: 'بدون فعالیت تأییدشده', value: noActivity.length, detail: 'در بازه هفته جاری', color: 'text-red-300', icon: ShieldAlert },
          { label: 'میانگین ساعت هفتگی', value: averageHours, detail: 'ساعت به‌ازای هر عضو فعال', color: 'text-blue-300', icon: Clock },
        ];
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-white">نمای زنده فعالیت کادر</h2>
              <span className="text-[10px] text-[#9AA4B2]">بر اساس نشست‌ها و گزارش‌های ثبت‌شده</span>
            </div>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
              {liveCards.map((item) => (
                <div key={item.label} className="caspian-surface rounded-2xl p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#9AA4B2]">
                    <span>{item.label}</span><item.icon className={`w-4 h-4 ${item.color}`} />
                  </div>
                  <div className={`mt-3 text-2xl font-bold font-mono-tabular ${item.color}`}>{item.value}</div>
                  <div className="mt-1 text-[10px] text-[#9AA4B2]">{item.detail}</div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="caspian-surface rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">روند فعالیت روزانه هفته جاری (ساعت)</h2>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="label" stroke="#9AA4B2" fontSize={11} />
                <YAxis stroke="#9AA4B2" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12 }}
                />
                <Area type="monotone" dataKey="hours" stroke="#F4C96B" fill="rgba(244,201,107,0.2)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="caspian-surface rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">عملکرد دپارتمان‌ها (ساعت تأییدشده)</h2>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis dataKey="name" stroke="#9AA4B2" fontSize={11} />
                <YAxis stroke="#9AA4B2" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12 }}
                />
                <Bar dataKey="hours" fill="#287BFF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="caspian-surface rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">برترین اعضای کادر بر اساس ساعات تاییدشده</h2>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={staffSeries} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis type="number" stroke="#9AA4B2" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#9AA4B2" fontSize={11} width={110} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12 }}
                />
                <Bar dataKey="hours" fill="#F4C96B" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="caspian-surface rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-white">توزیع وضعیت گزارش‌های فعالیت</h2>
          <div className="h-64 flex items-center justify-center" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusPie} dataKey="value" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={3}>
                  {statusPie.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs text-[#9AA4B2]">
            {statusPie.map((s) => (
              <span key={s.name} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
                <span>{s.name}: {s.value}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
