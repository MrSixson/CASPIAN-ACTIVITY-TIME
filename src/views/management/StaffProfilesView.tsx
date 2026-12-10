import React, { useMemo, useState } from 'react';
import { Activity, CalendarDays, Clock3, Search, ShieldCheck, UserRound } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import type { StaffUser } from '../../types/caspian';
import { calculateWeeklyProgress, formatMinutesToHoursText, formatTehranDateTime, getTehranWeekRange, toJalaliDate } from '../../utils/tehranDate';
import { AccountStatusText, StaffAvatar } from '../../components/CaspianUI';

export const StaffProfilesView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [status, setStatus] = useState<'ALL' | 'APPROVED' | 'PENDING' | 'SUSPENDED'>('ALL');
  const week = getTehranWeekRange();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.users.filter((u) => {
      if (status !== 'ALL' && u.status !== status) return false;
      if (!q) return true;
      return [u.firstName, u.lastName, u.username, u.staffCode].some((v) => (v || '').toLowerCase().includes(q));
    }).sort((a, b) => a.firstName.localeCompare(b.firstName, 'fa'));
  }, [data.users, search, status]);

  const selected: StaffUser | undefined = data.users.find((u) => u.uid === selectedId) || filtered[0];
  const role = selected ? data.roles.find((r) => r.id === selected.rankId) : undefined;
  const department = selected ? data.departments.find((d) => d.id === selected.departmentId) : undefined;
  const reports = useMemo(() => selected ? data.reports.filter((r) => r.userId === selected.uid) : [], [selected, data.reports]);
  const approvedReports = reports.filter((r) => r.status === 'APPROVED' || r.status === 'VERIFIED_BY_FOUNDER');
  const weekMinutes = selected ? approvedReports.filter((r) => r.dateGregorian >= week.weekStart && r.dateGregorian <= week.weekEnd).reduce((sum, r) => sum + r.durationMinutes, 0) : 0;
  const openSessions = selected ? data.sessions.filter((s) => s.userId === selected.uid && s.status === 'OPEN') : [];
  const chart = week.days.map((day) => ({
    day: toJalaliDate(day).slice(5),
    hours: Number((approvedReports.filter((r) => r.dateGregorian === day).reduce((sum, r) => sum + r.durationMinutes, 0) / 60).toFixed(1)),
  }));
  const lastLogin = selected ? formatTehranDateTime(selected.lastLoginAt) : null;
  const progress = calculateWeeklyProgress(weekMinutes, 1260);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">پروفایل اختصاصی اعضای کادر</h1>
        <p className="mt-1 text-xs text-[#9AA4B2]">نمای یکپارچه اطلاعات سازمانی، سوابق فعالیت و عملکرد هفتگی اعضا</p>
      </div>

      <div className="caspian-surface rounded-2xl p-4 grid grid-cols-1 md:grid-cols-[1fr_190px] gap-3">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9AA4B2]" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setSelectedId(''); }} placeholder="جستجو با نام، نام کاربری یا کد پرسنلی..." className="w-full rounded-xl bg-[#070B12] border border-white/10 pr-10 pl-3 py-3 text-xs text-white" />
        </div>
        <select value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setSelectedId(''); }} className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-3 text-xs text-white">
          <option value="ALL">همه وضعیت‌ها</option><option value="APPROVED">تأییدشده</option><option value="PENDING">در انتظار تأیید</option><option value="SUSPENDED">تعلیق‌شده</option>
        </select>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-5">
        <aside className="caspian-surface rounded-2xl p-3 space-y-2 h-fit">
          <div className="flex items-center justify-between px-2 py-1"><h2 className="text-sm font-bold text-white">اعضای کادر</h2><span className="text-[11px] text-[#9AA4B2]">{filtered.length} عضو</span></div>
          <div className="space-y-1 max-h-[620px] overflow-y-auto">
            {filtered.map((u) => {
              const active = (selected?.uid || '') === u.uid;
              const rank = data.roles.find((r) => r.id === u.rankId);
              return <button key={u.uid} type="button" onClick={() => setSelectedId(u.uid)} className={`w-full flex items-center gap-3 p-3 rounded-xl text-right transition ${active ? 'bg-[#F4C96B]/10 border border-[#F4C96B]/30' : 'hover:bg-white/[0.04] border border-transparent'}`}>
                <StaffAvatar photoURL={u.photoURL} name={`${u.firstName} ${u.lastName}`} isFounder={u.rankId === 'founder'} size="sm" />
                <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-white truncate">{u.firstName} {u.lastName}</span><span className="block text-[10px] text-[#9AA4B2] truncate">{rank?.nameFa || u.rankId} · {u.staffCode}</span></span>
                <span className={`w-2 h-2 rounded-full ${u.status === 'APPROVED' ? 'bg-emerald-400' : u.status === 'PENDING' ? 'bg-amber-400' : 'bg-red-400'}`} />
              </button>;
            })}
            {filtered.length === 0 && <p className="p-5 text-center text-xs text-[#9AA4B2]">عضوی با این مشخصات پیدا نشد.</p>}
          </div>
        </aside>

        {selected ? <section className="space-y-4 min-w-0">
          <div className="caspian-surface rounded-2xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <StaffAvatar photoURL={selected.photoURL} name={`${selected.firstName} ${selected.lastName}`} isFounder={selected.rankId === 'founder'} size="lg" />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold text-white">{selected.firstName} {selected.lastName}</h2><AccountStatusText status={selected.status} /></div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#9AA4B2]"><span>کد پرسنلی: <b className="text-[#F4C96B]">{selected.staffCode}</b></span><span>نام کاربری: {selected.username}</span><span>رنک: {role?.nameFa || selected.rankId}</span><span>دپارتمان: {department?.nameFa || 'تخصیص‌نیافته'}</span></div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#9AA4B2]"><span>TeamSpeak: {selected.teamspeakUsername || 'ثبت نشده'}</span><span>Discord: {selected.discordUsername || 'ثبت نشده'}</span><span>آخرین ورود: {lastLogin?.jalali || 'نامشخص'} {lastLogin?.time || ''}</span></div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'مجموع ساعات تأییدشده', value: formatMinutesToHoursText(selected.totalApprovedMinutes), icon: ShieldCheck, color: 'text-emerald-400' },
              { label: 'فعالیت تأییدشده این هفته', value: formatMinutesToHoursText(weekMinutes), icon: Clock3, color: 'text-[#F4C96B]' },
              { label: 'نشست باز', value: String(openSessions.length), icon: Activity, color: 'text-blue-300' },
              { label: 'گزارش‌های تأییدشده', value: String(approvedReports.length), icon: CalendarDays, color: 'text-white' },
            ].map((item) => <div key={item.label} className="caspian-surface rounded-2xl p-4"><div className="flex items-center justify-between gap-2 text-[10px] text-[#9AA4B2]"><span>{item.label}</span><item.icon className={`w-4 h-4 ${item.color}`} /></div><div className={`mt-3 text-lg font-bold ${item.color}`}>{item.value}</div></div>)}
          </div>

          <div className="caspian-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-bold text-white">روند فعالیت هفتگی</h3><span className={`text-xs ${progress.isSufficient ? 'text-emerald-400' : 'text-[#F4C96B]'}`}>{progress.percentage}% از حدنصاب هفتگی</span></div>
            <div className="h-56" dir="ltr"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" /><XAxis dataKey="day" stroke="#9AA4B2" fontSize={11} /><YAxis stroke="#9AA4B2" fontSize={11} /><Tooltip contentStyle={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12 }} /><Area type="monotone" dataKey="hours" stroke="#F4C96B" fill="rgba(244,201,107,0.18)" /></AreaChart></ResponsiveContainer></div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full rounded-full bg-[#F4C96B]" style={{ width: `${Math.min(100, progress.percentage)}%` }} /></div>
            <p className="text-[11px] text-[#9AA4B2]">حدنصاب نمایش‌داده‌شده: ۲۱ ساعت در هفته. مبنای محاسبه، گزارش‌های تأییدشده است.</p>
          </div>

          <div className="caspian-surface rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3">آخرین سوابق فعالیت</h3>
            <div className="space-y-2">
              {reports.slice().sort((a,b) => b.dateGregorian.localeCompare(a.dateGregorian) || b.startTime.localeCompare(a.startTime)).slice(0,8).map((report) => <div key={report.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-[#070B12]/70 border border-white/[0.06]"><div className="min-w-0"><div className="text-xs font-semibold text-white">{report.category}</div><div className="text-[10px] text-[#9AA4B2] mt-1">{report.dateJalali || report.dateGregorian} · {report.startTime} تا {report.endTime}</div></div><div className="flex items-center gap-3 text-[11px]"><span className="text-[#F4C96B]">{formatMinutesToHoursText(report.durationMinutes)}</span><span className={report.status === 'REJECTED' ? 'text-red-400' : report.status === 'PENDING' || report.status === 'UNDER_REVIEW' ? 'text-blue-300' : 'text-emerald-400'}>{report.status === 'VERIFIED_BY_FOUNDER' ? 'تأیید بنیان‌گذار' : report.status === 'APPROVED' ? 'تأییدشده' : report.status === 'REJECTED' ? 'ردشده' : 'در انتظار بررسی'}</span></div></div>)}
              {reports.length === 0 && <p className="text-xs text-[#9AA4B2] py-5 text-center">هنوز سابقه فعالیتی برای این عضو ثبت نشده است.</p>}
            </div>
          </div>
        </section> : <div className="caspian-surface rounded-2xl p-10 flex flex-col items-center justify-center text-center text-[#9AA4B2]"><UserRound className="w-8 h-8 mb-3" /><p className="text-sm">برای مشاهده پروفایل، یکی از اعضا را انتخاب کنید.</p></div>}
      </div>
    </div>
  );
};
