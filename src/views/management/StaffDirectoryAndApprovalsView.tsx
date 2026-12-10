import React, { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Edit3, History, Search, UserCheck, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { updateStaffAccount } from '../../services/caspianService';
import type { AccountStatus, StaffUser } from '../../types/caspian';
import { formatMinutesToHoursText, formatTehranDateTime, toJalaliDate } from '../../utils/tehranDate';
import {
  AccountStatusText,
  ActivityStatusBadge,
  CaspianModal,
  EmptyState,
  StaffAvatar,
} from '../../components/CaspianUI';

export const StaffDirectoryView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, isFounder, hasPermission } = useAuth();
  const [search, setSearch] = useState('');
  const [rankFilter, setRankFilter] = useState('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL');
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [historyUser, setHistoryUser] = useState<StaffUser | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    rankId: '',
    departmentId: '',
    status: 'APPROVED' as AccountStatus,
    teamspeakUsername: '',
    discordUsername: '',
  });
  const [busy, setBusy] = useState(false);

  const canManage = isFounder || hasPermission('staff_management') || hasPermission('account_management');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.users.filter((u) => {
      if (rankFilter !== 'ALL' && u.rankId !== rankFilter) return false;
      if (deptFilter !== 'ALL' && u.departmentId !== deptFilter) return false;
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.staffCode.toLowerCase().includes(q)
      );
    });
  }, [data.users, search, rankFilter, deptFilter, statusFilter]);

  const openEdit = (u: StaffUser) => {
    setEditingUser(u);
    setEditForm({
      firstName: u.firstName,
      lastName: u.lastName,
      rankId: u.rankId,
      departmentId: u.departmentId || 'support',
      status: u.status,
      teamspeakUsername: u.teamspeakUsername || '',
      discordUsername: u.discordUsername || '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile || !editingUser) return;
    setBusy(true);
    try {
      await updateStaffAccount({
        targetUser: editingUser,
        actor: staffProfile,
        updates: editForm,
      });
      setEditingUser(null);
    } finally {
      setBusy(false);
    }
  };

  const userReports = useMemo(
    () => (historyUser ? data.reports.filter((r) => r.userId === historyUser.uid) : []),
    [historyUser, data.reports],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">دایرکتوری کامل کادر کاسپین</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            جستجو، فیلتر، تغییر رنک، تخصیص دپارتمان و بررسی سوابق کادر
          </p>
        </div>
      </div>

      <div className="caspian-surface rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#9AA4B2] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="نام، یوزرنیم یا کد پرسنلی..."
            className="w-full rounded-xl bg-[#070B12] border border-white/10 pr-9 pl-3 py-2 text-xs text-white"
          />
        </div>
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | AccountStatus)}
          className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">همه وضعیت‌ها</option>
          <option value="APPROVED">تأییدشده</option>
          <option value="PENDING">در انتظار تأیید</option>
          <option value="SUSPENDED">تعلیق‌شده</option>
          <option value="REJECTED">ردشده</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title="عضوی یافت نشد" description="فیلترهای جستجو را تغییر دهید." />
      ) : (
        <div className="caspian-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white/[0.03] border-b border-white/10 text-[#9AA4B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">عضو</th>
                  <th className="px-4 py-3 font-medium">کد پرسنلی</th>
                  <th className="px-4 py-3 font-medium">رنک</th>
                  <th className="px-4 py-3 font-medium">دپارتمان</th>
                  <th className="px-4 py-3 font-medium">ساعات تأییدشده</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((u) => {
                  const role = data.roles.find((r) => r.id === u.rankId);
                  const dept = data.departments.find((d) => d.id === u.departmentId);
                  return (
                    <tr key={u.uid} className="hover:bg-white/[0.03] transition">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <StaffAvatar
                            photoURL={u.photoURL}
                            name={`${u.firstName} ${u.lastName}`}
                            isFounder={u.rankId === 'founder'}
                            size="sm"
                          />
                          <div>
                            <div className="font-semibold text-white">
                              {u.firstName} {u.lastName}
                            </div>
                            {isFounder && u.uid === staffProfile?.uid && (
                              <div className="text-[10px] font-semibold text-[#F4C96B]">Site Founder</div>
                            )}
                            <div className="text-[11px] text-[#9AA4B2]" dir="ltr">
                              @{u.username}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono-tabular text-[#F4C96B]">{u.staffCode}</td>
                      <td className="px-4 py-3 text-white">{role?.nameFa || u.rankId}</td>
                      <td className="px-4 py-3 text-[#9AA4B2]">{dept?.nameFa || '—'}</td>
                      <td className="px-4 py-3 tabular-nums text-white">
                        {formatMinutesToHoursText(u.totalApprovedMinutes)}
                      </td>
                      <td className="px-4 py-3">
                        <AccountStatusText status={u.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setHistoryUser(u)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#287BFF]"
                            title="تاریخچه فعالیت"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#F4C96B]"
                              title="ویرایش مشخصات و رنک"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CaspianModal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`ویرایش کادر: ${editingUser?.firstName || ''} ${editingUser?.lastName || ''}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام</label>
              <input
                type="text"
                required
                value={editForm.firstName}
                onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام خانوادگی</label>
              <input
                type="text"
                required
                value={editForm.lastName}
                onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">رنک سازمانی</label>
              <select
                value={editForm.rankId}
                onChange={(e) => setEditForm((p) => ({ ...p, rankId: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              >
                {data.roles.map((r) => (
                  <option key={r.id} value={r.id} disabled={!isFounder && r.id === 'founder'}>
                    {r.nameFa}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">دپارتمان</label>
              <select
                value={editForm.departmentId}
                onChange={(e) => setEditForm((p) => ({ ...p, departmentId: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              >
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nameFa}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">وضعیت حساب</label>
              <select
                value={editForm.status}
                onChange={(e) =>
                  setEditForm((p) => ({ ...p, status: e.target.value as AccountStatus }))
                }
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              >
                <option value="APPROVED">تأییدشده (APPROVED)</option>
                <option value="PENDING">در انتظار (PENDING)</option>
                <option value="SUSPENDED">تعلیق (SUSPENDED)</option>
                <option value="REJECTED">ردشده (REJECTED)</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">TeamSpeak</label>
              <input
                type="text"
                dir="ltr"
                value={editForm.teamspeakUsername}
                onChange={(e) => setEditForm((p) => ({ ...p, teamspeakUsername: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm"
          >
            {busy ? 'در حال ذخیره...' : 'اعمال تغییرات'}
          </button>
        </form>
      </CaspianModal>

      <CaspianModal
        open={Boolean(historyUser)}
        onClose={() => setHistoryUser(null)}
        title={`سوابق فعالیت: ${historyUser?.firstName || ''} ${historyUser?.lastName || ''}`}
      >
        <div className="space-y-2.5 max-h-96 overflow-y-auto">
          {userReports.length === 0 ? (
            <p className="text-xs text-[#9AA4B2]">گزارشی برای این عضو ثبت نشده است.</p>
          ) : (
            userReports.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-xl bg-[#070B12] border border-white/10 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-semibold text-white">
                    {r.reportCode} · {r.dateJalali || toJalaliDate(r.dateGregorian)}
                  </div>
                  <div className="text-[#9AA4B2] text-[11px]">{r.description}</div>
                </div>
                <ActivityStatusBadge status={r.status} />
              </div>
            ))
          )}
        </div>
      </CaspianModal>
    </div>
  );
};

export const AccountApprovalsView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile } = useAuth();
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const pendingUsers = useMemo(
    () => data.users.filter((u) => u.status === 'PENDING'),
    [data.users],
  );

  const handleDecision = async (targetUser: StaffUser, status: AccountStatus) => {
    if (!staffProfile) return;
    setBusyUid(targetUser.uid);
    try {
      await updateStaffAccount({ targetUser, actor: staffProfile, updates: { status } });
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">تأیید حساب‌های جدید کادر</h1>
        <p className="text-xs text-[#9AA4B2] mt-1">
          بررسی و تصمیم‌گیری درباره حساب‌های ثبت‌نام‌شده در وضعیت در انتظار تأیید
        </p>
      </div>

      {pendingUsers.length === 0 ? (
        <EmptyState
          title="صف تأیید خالی است"
          description="در حال حاضر هیچ حساب جدیدی منتظر تأیید مدیریت نیست."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pendingUsers.map((u) => {
            const dt = formatTehranDateTime(u.createdAt);
            return (
              <div key={u.uid} className="caspian-surface rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <StaffAvatar photoURL={u.photoURL} name={u.firstName} />
                    <div>
                      <div className="text-sm font-bold text-white">
                        {u.firstName} {u.lastName}
                      </div>
                      <div className="text-xs text-[#9AA4B2] font-mono-tabular" dir="ltr">
                        @{u.username} · {u.staffCode}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-[#9AA4B2]">
                    {dt.jalali} {dt.time}
                  </span>
                </div>

                <div className="text-xs text-[#9AA4B2] grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                  <span>TeamSpeak: {u.teamspeakUsername || '—'}</span>
                  <span>Discord: {u.discordUsername || '—'}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busyUid === u.uid}
                    onClick={() => handleDecision(u, 'APPROVED')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-xs font-bold text-emerald-300 transition"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>تأیید و فعال‌سازی</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === u.uid}
                    onClick={() => handleDecision(u, 'REJECTED')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-semibold text-red-300 transition"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رد درخواست</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === u.uid}
                    onClick={() => handleDecision(u, 'SUSPENDED')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#9AA4B2] transition"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>تعلیق</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
