import { toUserMessage } from '../../utils/appErrors';
import React, { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Award, BellRing, Camera, CheckCircle2, Eye, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import {
  createNotification,
  fetchActivityProof,
  fetchVerificationHistory,
  reviewActivityReport,
} from '../../services/caspianService';
import type {
  ActivityProof,
  ActivityReport,
  ActivitySession,
  ActivityStatus,
  ActivityVerificationRecord,
} from '../../types/caspian';
import {
  calculateWeeklyProgress,
  formatMinutesToHoursText,
  formatTehranDateTime,
  getTehranTodayGregorian,
  getTehranWeekRange,
  toJalaliDate,
} from '../../utils/tehranDate';
import { ActivityStatusBadge, CaspianModal, EmptyState } from '../../components/CaspianUI';

export const ActivityVerificationView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, isFounder } = useAuth();
  const [statusFilter, setStatusFilter] = useState<'ALL' | ActivityStatus>('ALL');
  const [selectedReport, setSelectedReport] = useState<ActivityReport | null>(null);
  const [comment, setComment] = useState('');
  const [trail, setTrail] = useState<ActivityVerificationRecord[]>([]);
  const [proof, setProof] = useState<ActivityProof | null>(null);
  const [onlineSession, setOnlineSession] = useState<ActivitySession | null>(null);
  const [loadingModal, setLoadingModal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    return data.reports.filter((r) =>
      statusFilter === 'ALL' ? true : r.status === statusFilter,
    );
  }, [data.reports, statusFilter]);

  const openReviewModal = async (report: ActivityReport) => {
    setSelectedReport(report);
    setComment('');
    setProof(null);
    setOnlineSession(data.sessions.find((session) => session.reportCode === report.reportCode) ?? null);
    setTrail([]);
    setErrorMsg(null);
    setLoadingModal(true);
    try {
      const [history, loadedProof] = await Promise.all([
        fetchVerificationHistory(report.id) as Promise<ActivityVerificationRecord[]>,
        report.hasTeamSpeakProof ? fetchActivityProof(report.id).catch(() => null) : Promise.resolve(null),
      ]);
      setTrail(history);
      setProof(loadedProof);
    } finally {
      setLoadingModal(false);
    }
  };

  const handleQuickDecision = async (
    report: ActivityReport,
    newStatus: ActivityStatus,
    customComment = '',
  ) => {
    if (!staffProfile || !isFounder) return;
    setBusyId(report.id);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await reviewActivityReport({
        report,
        actor: staffProfile,
        newStatus,
        comment: customComment,
      });
      setActionMsg(
        newStatus === 'VERIFIED_BY_FOUNDER'
          ? `گزارش ${report.reportCode} تأیید شد و اعلان «توسط آقای بهرامیان فعالیت شما تایید شد» برای ${report.userName} ارسال گردید.`
          : `گزارش ${report.reportCode} رد شد و اعلان «آقای بهرامیان گزارش شما را رد کرد» برای ${report.userName} ارسال گردید.`,
      );
      if (selectedReport?.id === report.id) {
        setSelectedReport(null);
      }
    } catch (err) {
      setErrorMsg(toUserMessage(err, 'DATA-002'));
    } finally {
      setBusyId(null);
    }
  };

  if (!isFounder) {
    return (
      <div className="caspian-surface rounded-2xl p-8 text-center space-y-3 max-w-xl mx-auto">
        <Lock className="w-8 h-8 text-[#F4C96B] mx-auto" />
        <h2 className="text-base font-bold text-white">دسترسی انحصاری Caspian Founder</h2>
        <p className="text-xs text-[#9AA4B2] leading-relaxed">
          تأیید یا رد گزارش‌های فعالیت کادر به‌صورت انحصاری فقط توسط رنک Caspian Founder قابل انجام
          است.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">بررسی، تأیید و رد گزارش‌های فعالیت</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            کنترل انحصاری Caspian Founder: تأیید فعالیت تمام کادر یا رد گزارش در صورت مشکل / عدم صحت مدرک TeamSpeak
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ActivityStatus)}
          className="rounded-xl bg-[#0B1220] border border-white/10 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">همه گزارش‌ها</option>
          <option value="PENDING">در انتظار بررسی</option>
          <option value="UNDER_REVIEW">در حال بررسی</option>
          <option value="VERIFIED_BY_FOUNDER">تأییدشده توسط Founder</option>
          <option value="REJECTED">ردشده</option>
        </select>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {errorMsg && !selectedReport && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {filteredReports.length === 0 ? (
        <EmptyState
          title="گزارشی برای نمایش وجود ندارد"
          description="فیلتر وضعیت را تغییر دهید یا منتظر ارسال گزارش‌های جدید کادر باشید."
        />
      ) : (
        <>
      <div className="caspian-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white/[0.03] border-b border-white/10 text-[#9AA4B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">شناسه</th>
                  <th className="px-4 py-3 font-medium">عضو کادر</th>
                  <th className="px-4 py-3 font-medium">تاریخ و بازه</th>
                  <th className="px-4 py-3 font-medium">مدت</th>
                  <th className="px-4 py-3 font-medium">مدرک TS</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">تصمیم Caspian Founder</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredReports.map((r) => {
                  const isSelf = r.userId === staffProfile?.uid;
                  const rowBusy = busyId === r.id;
                  return (
                    <tr key={r.id} className="hover:bg-white/[0.03] transition">
                      <td className="px-4 py-3 font-mono-tabular text-[#F4C96B]">{r.reportCode}</td>
                      <td className="px-4 py-3 font-semibold text-white">{r.userName}</td>
                      <td className="px-4 py-3 tabular-nums text-[#9AA4B2]">
                        {r.dateJalali || toJalaliDate(r.dateGregorian)} ·{' '}
                        <span className="font-mono-tabular" dir="ltr">
                          {r.startTime}-{r.endTime}
                        </span>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-white">
                        {formatMinutesToHoursText(r.durationMinutes)}
                      </td>
                      <td className="px-4 py-3">
                        {r.hasTeamSpeakProof ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300 text-[11px]">
                            <Camera className="w-3.5 h-3.5" />
                            <span>دارد</span>
                          </span>
                        ) : (
                          <span className="text-[#9AA4B2] text-[11px]">قدیمی</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <ActivityStatusBadge status={r.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openReviewModal(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#287BFF]/20 hover:bg-[#287BFF]/30 text-blue-200 font-medium transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>مدرک و جزئیات</span>
                          </button>

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => handleQuickDecision(r, 'VERIFIED_BY_FOUNDER')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold disabled:opacity-50 transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>تأیید فعالیت</span>
                              </button>
                              <button
                                type="button"
                                disabled={rowBusy}
                                onClick={() => openReviewModal(r)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 font-semibold disabled:opacity-50 transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>رد گزارش</span>
                              </button>
                            </>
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
        </>
      )}

      <CaspianModal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={`بررسی گزارش ${selectedReport?.reportCode || ''}`}
        subtitle={`${selectedReport?.userName || ''} · ${selectedReport?.category || ''}`}
        maxWidthClass="max-w-2xl"
      >
        {selectedReport && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#070B12] border border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#9AA4B2]">
                  {selectedReport.dateJalali || toJalaliDate(selectedReport.dateGregorian)} ({selectedReport.dateGregorian})
                </span>
                <span className="font-mono-tabular text-[#F4C96B]" dir="ltr">
                  {selectedReport.startTime} - {selectedReport.endTime} ({formatMinutesToHoursText(selectedReport.durationMinutes)})
                </span>
              </div>
              <p className="text-white leading-relaxed">{selectedReport.description}</p>
              {selectedReport.evidence && (
                <div className="pt-2 border-t border-white/10 text-blue-300 break-all">
                  شواهد متنی: {selectedReport.evidence}
                </div>
              )}
            </div>

            {/* TeamSpeak Screenshot Proof */}
            <div className="p-4 rounded-xl bg-[#070B12] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#F4C96B] flex items-center gap-1.5">
                  <Camera className="w-4 h-4" />
                  <span>تصویر مدرک آنلاین بودن در TeamSpeak</span>
                </span>
                {selectedReport.proofFileName && (
                  <span className="text-[11px] font-mono-tabular text-[#9AA4B2]" dir="ltr">
                    {selectedReport.proofFileName}
                  </span>
                )}
              </div>
              {loadingModal ? (
                <div className="py-8 text-center text-xs text-[#9AA4B2]">در حال بارگذاری تصویر مدرک...</div>
              ) : proof ? (
                <img
                  src={proof.imageDataUrl}
                  alt="مدرک آنلاین بودن TeamSpeak"
                  className="w-full max-h-80 object-contain rounded-xl border border-white/10 bg-black/50"
                />
              ) : (
                <div className="py-4 text-center text-xs text-amber-300">
                  تصویر مدرکی برای این گزارش ثبت نشده است.
                </div>
              )}
            </div>

            {onlineSession?.startProofDataUrl && (
              <div className="p-4 rounded-xl bg-[#070B12] border border-white/10 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                  <Camera className="w-4 h-4" />
                  <span>مدرک آنلاین شدن در TeamSpeak</span>
                  <span className="text-[#9AA4B2] font-normal">({onlineSession.startProofFileName})</span>
                </div>
                <img
                  src={onlineSession.startProofDataUrl}
                  alt="مدرک آنلاین شدن TeamSpeak"
                  className="w-full max-h-80 object-contain rounded-xl border border-white/10 bg-black/50"
                />
                <div className="text-[11px] text-[#9AA4B2]">زمان ثبت آنلاین شدن: {onlineSession.dateJalali} · {onlineSession.startTime}</div>
              </div>
            )}

            {selectedReport.userId === staffProfile?.uid && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
                بر اساس قوانین امنیتی کاسپین، امکان تأیید یا رد گزارش فعالیت متعلق به خودتان وجود ندارد.
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            {selectedReport.userId !== staffProfile?.uid && (
              <div className="space-y-3">
                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="توضیحات تأیید یا علت رد گزارش (در صورت مشکل یا عدم صحت گزارش)..."
                  className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-xs text-white"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyId === selectedReport.id}
                    onClick={() => handleQuickDecision(selectedReport, 'VERIFIED_BY_FOUNDER', comment)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] text-xs font-bold hover:brightness-110 disabled:opacity-50"
                  >
                    <Award className="w-4 h-4" />
                    <span>تأیید فعالیت (ارسال اعلان تایید آقای بهرامیان)</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedReport.id}
                    onClick={() => handleQuickDecision(selectedReport, 'REJECTED', comment)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-xs text-red-200 font-bold disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>رد گزارش (عدم صحت / مشکل)</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === selectedReport.id}
                    onClick={() => handleQuickDecision(selectedReport, 'UNDER_REVIEW', comment)}
                    className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#287BFF]/20 hover:bg-[#287BFF]/30 border border-[#287BFF]/40 text-xs text-blue-200 font-semibold disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>در حال بررسی</span>
                  </button>
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-white/10 space-y-2">
              <h4 className="text-xs font-bold text-[#9AA4B2]">تاریخچه اقدامات روی این گزارش</h4>
              {trail.map((t) => {
                const dt = formatTehranDateTime(t.timestamp);
                return (
                  <div key={t.id} className="text-[11px] text-[#9AA4B2] flex items-center justify-between">
                    <span>
                      {t.actorName} ({t.action}) {t.comment ? `— ${t.comment}` : ''}
                    </span>
                    <span className="font-mono-tabular">{dt.jalali} {dt.time}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CaspianModal>
    </div>
  );
};

export const ActivityMonitoringView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { systemSettings } = useAuth();
  const [sendingWarn, setSendingWarn] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const dailyReq = systemSettings?.dailyRequiredMinutes ?? 180;
  const weeklyReq = systemSettings?.weeklyRequiredMinutes ?? 1260;

  const today = getTehranTodayGregorian();
  const weekRange = getTehranWeekRange();

  const staffRows = useMemo(() => {
    const isCounted = (s: string) => s === 'APPROVED' || s === 'VERIFIED_BY_FOUNDER';
    return data.users
      .filter((u) => u.status === 'APPROVED' && u.rankId !== 'member')
      .map((u) => {
        const dailyMins = data.reports
          .filter((r) => r.userId === u.uid && r.dateGregorian === today && isCounted(r.status))
          .reduce((s, r) => s + r.durationMinutes, 0);
        const weeklyMins = data.reports
          .filter(
            (r) =>
              r.userId === u.uid &&
              r.dateGregorian >= weekRange.weekStart &&
              r.dateGregorian <= weekRange.weekEnd &&
              isCounted(r.status),
          )
          .reduce((s, r) => s + r.durationMinutes, 0);
        const weekly = calculateWeeklyProgress(weeklyMins, weeklyReq);
        return {
          user: u,
          dailyMins,
          weeklyMins,
          weekly,
          dailyMissing: Math.max(0, dailyReq - dailyMins),
        };
      })
      .sort((a, b) => a.weekly.percentage - b.weekly.percentage);
  }, [data.users, data.reports, today, weekRange, dailyReq, weeklyReq]);

  const selectedUser = data.users.find((user) => user.uid === selectedUserId) ??
    data.users.find((user) => user.status === 'APPROVED' && user.rankId !== 'member') ?? null;
  const trendSeries = useMemo(() => {
    if (!selectedUser) return [];
    const totals = new Map<string, number>();
    data.reports
      .filter((report) =>
        report.userId === selectedUser.uid &&
        report.status !== 'REJECTED'
      )
      .forEach((report) => {
        totals.set(report.dateGregorian, (totals.get(report.dateGregorian) ?? 0) + report.durationMinutes / 60);
      });
    return Array.from(totals.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, hours]) => ({ date: toJalaliDate(date).slice(5), hours: Number(hours.toFixed(2)) }));
  }, [data.reports, selectedUser]);
  const trendDirection = useMemo(() => {
    if (trendSeries.length < 2) return 'داده کافی برای تشخیص روند وجود ندارد';
    const midpoint = Math.floor(trendSeries.length / 2);
    const first = trendSeries.slice(0, midpoint).reduce((sum, item) => sum + item.hours, 0) / midpoint;
    const recent = trendSeries.slice(midpoint).reduce((sum, item) => sum + item.hours, 0) / (trendSeries.length - midpoint);
    if (recent > first + 0.05) return 'روند فعالیت صعودی است';
    if (recent < first - 0.05) return 'روند فعالیت نزولی است';
    return 'روند فعالیت تقریباً ثابت است';
  }, [trendSeries]);

  const sendWarning = async (uid: string) => {
    setSendingWarn(uid);
    try {
      const reqHours = (dailyReq / 60).toFixed(1).replace(/\.0$/, '');
      await createNotification({
        id: `warn_${uid}_${today}`,
        userId: uid,
        type: 'ACTIVITY_WARNING',
        title: 'هشدار فعالیت کاسپین',
        message: `شما امروز هنوز حداقل ${reqHours} ساعت فعالیت موردنیاز خود را تکمیل نکرده‌اید.`,
        category: 'activity',
        dedupeKey: `warn_${uid}_${today}`,
      });
    } finally {
      setSendingWarn(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">پایش خودکار و گزارش نقصان فعالیت</h1>
        <p className="text-xs text-[#9AA4B2] mt-1">
          حدنصاب روزانه: {formatMinutesToHoursText(dailyReq)} · حدنصاب هفتگی: {formatMinutesToHoursText(weeklyReq)} (منطقه زمانی Asia/Tehran)
        </p>
      </div>

        <div className="caspian-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">نمودار روند فعالیت هر عضو</h2>
            <p className="text-[11px] text-[#9AA4B2] mt-1">مجموع ساعات ثبت‌شده در هر روز، به‌جز گزارش‌های ردشده</p>
          </div>
          <select
            value={selectedUser?.uid ?? ''}
            onChange={(event) => setSelectedUserId(event.target.value)}
            className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white min-w-52"
          >
            {data.users.filter((user) => user.status === 'APPROVED' && user.rankId !== 'member').map((user) => (
              <option key={user.uid} value={user.uid}>{user.firstName} {user.lastName}</option>
            ))}
          </select>
        </div>
        {selectedUser ? (
          <>
            <div className="text-xs text-[#F4C96B]">{selectedUser.firstName} {selectedUser.lastName} · {trendDirection}</div>
            <div className="h-64" dir="ltr">
              {trendSeries.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="date" stroke="#9AA4B2" fontSize={11} />
                    <YAxis stroke="#9AA4B2" fontSize={11} unit="h" />
                    <Tooltip contentStyle={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12 }} />
                    <Line type="monotone" dataKey="hours" name="ساعت فعالیت" stroke="#F4C96B" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : <div className="h-full flex items-center justify-center text-xs text-[#9AA4B2]">هنوز گزارش تأییدشده‌ای برای این عضو وجود ندارد.</div>}
            </div>
          </>
        ) : <div className="py-10 text-center text-xs text-[#9AA4B2]">عضو تأییدشده‌ای برای نمایش نمودار وجود ندارد.</div>}
      </div>

      <div className="caspian-surface rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-white/[0.03] border-b border-white/10 text-[#9AA4B2]">
              <tr>
                <th className="px-4 py-3 font-medium">عضو کادر</th>
                <th className="px-4 py-3 font-medium">فعالیت امروز</th>
                <th className="px-4 py-3 font-medium">ساعت هفتگی تأییدشده</th>
                <th className="px-4 py-3 font-medium">کسری هفتگی</th>
                <th className="px-4 py-3 font-medium">درصد تکمیل</th>
                <th className="px-4 py-3 font-medium">هشدار</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {staffRows.map(({ user, dailyMins, weekly, dailyMissing }) => (
                <tr key={user.uid} className="hover:bg-white/[0.03] transition">
                  <td className="px-4 py-3 font-semibold text-white">
                    {user.firstName} {user.lastName}
                  </td>
                  <td className="px-4 py-3 tabular-nums">
                    <span className={dailyMissing > 0 ? 'text-[#F4C96B]' : 'text-emerald-400'}>
                      {formatMinutesToHoursText(dailyMins)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-white">
                    {weekly.approvedHours} / {weekly.requiredHours} ساعت
                  </td>
                  <td className="px-4 py-3 font-mono-tabular text-red-300">
                    {weekly.missingHours} ساعت
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            weekly.isSufficient ? 'bg-emerald-400' : 'bg-[#287BFF]'
                          }`}
                          style={{ width: `${weekly.percentage}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-white">{weekly.percentage}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {dailyMissing > 0 ? (
                      <button
                        type="button"
                        disabled={sendingWarn === user.uid}
                        onClick={() => sendWarning(user.uid)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F4C96B]/15 hover:bg-[#F4C96B]/25 text-[#F4C96B] text-[11px] font-semibold"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>ارسال هشدار</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-emerald-400">تکمیل شده</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
