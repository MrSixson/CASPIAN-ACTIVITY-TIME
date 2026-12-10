import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, Camera, CheckCircle2, Clock, ImagePlus, LogIn, LogOut, Send, Ticket as TicketIcon, Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { endActivitySession, startActivitySession } from '../../services/caspianService';
import { ACTIVITY_CATEGORIES } from '../../types/caspian';
import { compressImageToDataUrl, type CompressedImageProof } from '../../utils/imageProof';
import { formatMinutesToHoursText, getTehranTodayGregorian, toJalaliDate } from '../../utils/tehranDate';
import { ActivityStatusBadge, EmptyState } from '../../components/CaspianUI';

export const MyActivityView: React.FC<{
  data: CaspianDataState;
  onNavigate?: (page: string) => void;
}> = ({ data, onNavigate }) => {
  const { staffProfile, isFounder, systemSettings } = useAuth();
  const [onlineDate, setOnlineDate] = useState(getTehranTodayGregorian());
  const [onlineTime, setOnlineTime] = useState('14:00');
  const [onlineCategory, setOnlineCategory] = useState(ACTIVITY_CATEGORIES[0]);
  const [onlineDescription, setOnlineDescription] = useState('');
  const [onlineEvidence, setOnlineEvidence] = useState('');
  const [onlineProof, setOnlineProof] = useState<CompressedImageProof | null>(null);
  const [offlineDate, setOfflineDate] = useState(getTehranTodayGregorian());
  const [offlineTime, setOfflineTime] = useState('17:00');
  const [offlineCategory, setOfflineCategory] = useState(ACTIVITY_CATEGORIES[0]);
  const [offlineDescription, setOfflineDescription] = useState('');
  const [offlineEvidence, setOfflineEvidence] = useState('');
  const [offlineProof, setOfflineProof] = useState<CompressedImageProof | null>(null);
  const [compressing, setCompressing] = useState<'online' | 'offline' | null>(null);
  const [submitting, setSubmitting] = useState<'online' | 'offline' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const onlineInputRef = useRef<HTMLInputElement | null>(null);
  const offlineInputRef = useRef<HTMLInputElement | null>(null);

  const isMemberOnly = !isFounder && staffProfile?.rankId === 'member';
  const myReports = useMemo(
    () => data.reports.filter((r) => r.userId === staffProfile?.uid),
    [data.reports, staffProfile?.uid],
  );
  const activeSession = useMemo(
    () => data.sessions.find((session) => session.userId === staffProfile?.uid && session.status === 'OPEN') ?? null,
    [data.sessions, staffProfile?.uid],
  );
  const dailyReq = systemSettings?.dailyRequiredMinutes ?? 180;
  const todayApproved = useMemo(
    () => myReports
      .filter((r) => r.dateGregorian === getTehranTodayGregorian() && (r.status === 'APPROVED' || r.status === 'VERIFIED_BY_FOUNDER'))
      .reduce((sum, r) => sum + r.durationMinutes, 0),
    [myReports],
  );

  const handleProofChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
    kind: 'online' | 'offline',
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressing(kind);
    try {
      const compressed = await compressImageToDataUrl(file);
      if (kind === 'online') setOnlineProof(compressed);
      else setOfflineProof(compressed);
    } catch (err) {
      if (kind === 'online') setOnlineProof(null);
      else setOfflineProof(null);
      setErrorMsg(err instanceof Error ? err.message : 'خطا در پردازش تصویر مدرک TeamSpeak.');
    } finally {
      setCompressing(null);
      event.target.value = '';
    }
  };

  const handleOnlineSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!staffProfile || !onlineProof) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting('online');
    try {
      const id = await startActivitySession({
        user: staffProfile,
        dateGregorian: onlineDate,
        startTime: onlineTime,
        category: onlineCategory,
        description: onlineDescription,
        evidence: onlineEvidence,
        proof: onlineProof,
      });
      setSuccessMsg(`ثبت آنلاین شدن با شناسه ${id} انجام شد. اکنون جلسه فعالیت شما باز است؛ پس از پایان کار، فرم آفلاین شدن را تکمیل کنید.`);
      setOfflineDate(onlineDate);
      setOfflineCategory(onlineCategory);
      setOnlineDescription('');
      setOnlineEvidence('');
      setOnlineProof(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ثبت آنلاین شدن انجام نشد.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleOfflineSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!staffProfile || !offlineProof || !activeSession) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting('offline');
    try {
      const reportCode = await endActivitySession({
        user: staffProfile,
        dateGregorian: offlineDate,
        endTime: offlineTime,
        category: offlineCategory,
        description: offlineDescription,
        evidence: offlineEvidence,
        proof: offlineProof,
      });
      setSuccessMsg(`ثبت آفلاین شدن انجام شد. گزارش ${reportCode} ایجاد شد و مدت فعالیت پس از محاسبه به صف بررسی ارسال شد.`);
      setOfflineDescription('');
      setOfflineEvidence('');
      setOfflineProof(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ثبت آفلاین شدن انجام نشد.');
    } finally {
      setSubmitting(null);
    }
  };

  if (isMemberOnly) {
    return (
      <div className="caspian-surface caspian-gold-ring rounded-2xl p-8 text-center space-y-4 max-w-2xl mx-auto">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F4C96B]/15 border border-[#F4C96B]/40 flex items-center justify-center text-[#F4C96B]">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white">ثبت فعالیت برای رنک Member فعال نیست</h2>
        <p className="text-xs text-[#9AA4B2] leading-relaxed">برای ثبت فعالیت روزانه ابتدا باید از بخش تیکت درخواست ثبت رنک باز کنید.</p>
        {onNavigate && <button type="button" onClick={() => onNavigate('member_onboarding')} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"><TicketIcon className="w-4 h-4" />باز کردن تیکت درخواست ثبت رنک</button>}
      </div>
    );
  }

  const proofField = (
    kind: 'online' | 'offline',
    proof: CompressedImageProof | null,
    inputRef: React.RefObject<HTMLInputElement | null>,
  ) => (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-white flex items-center gap-1.5">
        <Camera className="w-3.5 h-3.5 text-[#F4C96B]" />
        تصویر مدرک TeamSpeak <span className="text-red-400">* اجباری</span>
      </label>
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleProofChange(e, kind)} className="hidden" />
      {!proof ? (
        <button type="button" disabled={compressing === kind} onClick={() => inputRef.current?.click()} className="w-full rounded-xl border-2 border-dashed border-[#F4C96B]/40 hover:border-[#F4C96B] bg-[#070B12]/70 p-4 text-center space-y-2 transition">
          <ImagePlus className="w-6 h-6 mx-auto text-[#F4C96B]" />
          <div className="text-xs font-semibold text-white">{compressing === kind ? 'در حال پردازش تصویر...' : 'انتخاب اسکرین‌شات TeamSpeak'}</div>
          <div className="text-[11px] text-[#9AA4B2]">PNG، JPG یا WEBP</div>
        </button>
      ) : (
        <div className="rounded-xl bg-[#070B12] border border-emerald-500/40 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-emerald-300 truncate" dir="ltr">{proof.fileName}</span>
            <button type="button" onClick={() => kind === 'online' ? setOnlineProof(null) : setOfflineProof(null)} className="p-1.5 rounded-lg bg-red-500/10 text-red-300" title="حذف تصویر"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
          <img src={proof.imageDataUrl} alt="پیش‌نمایش مدرک TeamSpeak" className="w-full max-h-36 object-contain rounded-lg border border-white/10 bg-black/40" />
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">ثبت و پیگیری فعالیت روزانه</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">مجموع ساعات تأییدشده امروز: <span className="text-white font-semibold">{formatMinutesToHoursText(todayApproved)}</span> از {formatMinutesToHoursText(dailyReq)}</p>
        </div>
        {activeSession && <span className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"><span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />جلسه آنلاین فعال</span>}
      </div>

      {errorMsg && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">{errorMsg}</div>}
      {successMsg && <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{successMsg}</span></div>}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <form onSubmit={handleOnlineSubmit} className="caspian-surface rounded-2xl p-5 space-y-4 h-fit">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400"><LogIn className="w-5 h-5" /></div>
            <div><h2 className="text-sm font-bold text-white">ثبت آنلاین شدن</h2><p className="text-[11px] text-[#9AA4B2]">شروع یک جلسه جدید فعالیت</p></div>
          </div>
          {activeSession && <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">یک جلسه باز از {activeSession.startTime} در تاریخ {activeSession.dateJalali} دارید. ابتدا همان جلسه را آفلاین کنید.</div>}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 text-xs text-[#9AA4B2]">تاریخ آنلاین شدن<input type="date" required value={onlineDate} onChange={(e) => setOnlineDate(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white" /></label>
            <label className="space-y-1.5 text-xs text-[#9AA4B2]">ساعت آنلاین شدن<input type="time" required value={onlineTime} onChange={(e) => setOnlineTime(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white font-mono-tabular" /></label>
          </div>
          <label className="block space-y-1.5 text-xs text-[#9AA4B2]">دسته‌بندی فعالیت<select value={onlineCategory} onChange={(e) => setOnlineCategory(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2.5 text-sm text-white">{ACTIVITY_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}</select></label>
          <label className="block space-y-1.5 text-xs text-[#9AA4B2]">توضیحات آنلاین شدن<textarea required minLength={5} rows={3} value={onlineDescription} onChange={(e) => setOnlineDescription(e.target.value)} placeholder="وضعیت حضور و فعالیت خود را توضیح دهید..." className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2.5 text-sm text-white" /></label>
          <label className="block space-y-1.5 text-xs text-[#9AA4B2]">لینک یا شماره تیکت (اختیاری)<input value={onlineEvidence} onChange={(e) => setOnlineEvidence(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white" /></label>
          {proofField('online', onlineProof, onlineInputRef)}
          <button type="submit" disabled={!!activeSession || submitting !== null || compressing !== null || !onlineProof} className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 text-[#06130C] font-bold text-sm disabled:opacity-40"><LogIn className="w-4 h-4" />{submitting === 'online' ? 'در حال ثبت...' : 'ثبت آنلاین شدن'}</button>
        </form>

        <form onSubmit={handleOfflineSubmit} className="caspian-surface rounded-2xl p-5 space-y-4 h-fit">
          <div className="flex items-center gap-2 border-b border-white/10 pb-3">
            <div className="w-9 h-9 rounded-xl bg-red-500/10 flex items-center justify-center text-red-400"><LogOut className="w-5 h-5" /></div>
            <div><h2 className="text-sm font-bold text-white">ثبت آفلاین شدن</h2><p className="text-[11px] text-[#9AA4B2]">پایان جلسه و محاسبه خودکار مدت فعالیت</p></div>
          </div>
          {activeSession ? (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">جلسه فعال: {activeSession.dateJalali} از ساعت <b dir="ltr">{activeSession.startTime}</b> · {activeSession.category}</div>
          ) : <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">جلسه آنلاین بازی برای شما وجود ندارد. ابتدا ثبت آنلاین شدن را انجام دهید.</div>}
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 text-xs text-[#9AA4B2]">تاریخ آفلاین شدن<input type="date" required value={offlineDate} onChange={(e) => setOfflineDate(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white" /></label>
            <label className="space-y-1.5 text-xs text-[#9AA4B2]">ساعت آفلاین شدن<input type="time" required value={offlineTime} onChange={(e) => setOfflineTime(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white font-mono-tabular" /></label>
          </div>
          <label className="block space-y-1.5 text-xs text-[#9AA4B2]">دسته‌بندی فعالیت<select value={offlineCategory} onChange={(e) => setOfflineCategory(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2.5 text-sm text-white">{ACTIVITY_CATEGORIES.map((cat) => <option key={cat} value={cat}>{cat}</option>)}</select></label>
          <label className="block space-y-1.5 text-xs text-[#9AA4B2]">توضیحات پایان فعالیت<textarea required minLength={5} rows={3} value={offlineDescription} onChange={(e) => setOfflineDescription(e.target.value)} placeholder="خلاصه فعالیت انجام‌شده در این بازه..." className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2.5 text-sm text-white" /></label>
          <label className="block space-y-1.5 text-xs text-[#9AA4B2]">لینک یا شماره تیکت (اختیاری)<input value={offlineEvidence} onChange={(e) => setOfflineEvidence(e.target.value)} className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white" /></label>
          {proofField('offline', offlineProof, offlineInputRef)}
          <button type="submit" disabled={!activeSession || submitting !== null || compressing !== null || !offlineProof} className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-red-500 text-white font-bold text-sm disabled:opacity-40"><LogOut className="w-4 h-4" />{submitting === 'offline' ? 'در حال محاسبه و ثبت...' : 'ثبت آفلاین شدن و محاسبه مدت'}</button>
        </form>
      </div>

      <div className="caspian-surface rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between"><h2 className="text-sm font-bold text-white flex items-center gap-2"><Clock className="w-4 h-4 text-[#287BFF]" />گزارش‌های اخیر شما</h2><span className="text-xs text-[#9AA4B2] tabular-nums">{myReports.length} گزارش</span></div>
        {myReports.length === 0 ? <EmptyState title="هیچ فعالیتی ثبت نشده است" description="پس از ثبت آنلاین شدن و سپس آفلاین شدن، گزارش محاسبه‌شده در این بخش نمایش داده می‌شود." /> : (
          <div className="space-y-3">{myReports.slice(0, 12).map((report) => (
            <div key={report.id} className="p-4 rounded-xl bg-[#070B12]/70 border border-white/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-xs"><span className="font-mono-tabular text-[#F4C96B] font-semibold">{report.reportCode}</span><span className="text-[#9AA4B2]">·</span><span className="text-white">{report.category}</span>{report.hasTeamSpeakProof && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-300"><Camera className="w-3 h-3" />مدرک TS</span>}</div><ActivityStatusBadge status={report.status} /></div>
              <p className="text-xs text-[#9AA4B2] leading-relaxed">{report.description}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9AA4B2] pt-1 border-t border-white/[0.06]"><span>{report.dateJalali || toJalaliDate(report.dateGregorian)} ({report.dateGregorian})</span><span className="font-mono-tabular" dir="ltr">{report.startTime} → {report.endTime} ({formatMinutesToHoursText(report.durationMinutes)})</span></div>
              {(report.reviewComment || report.founderComment) && <div className={`text-[11px] rounded-lg p-2.5 border ${report.status === 'REJECTED' ? 'text-red-200 bg-red-500/10 border-red-500/30' : 'text-blue-200 bg-[#287BFF]/10 border-[#287BFF]/25'}`}>{report.founderComment ? `یادداشت بنیان‌گذار: ${report.founderComment}` : `یادداشت بررسی‌کننده (${report.reviewerName}): ${report.reviewComment}`}</div>}
            </div>
          ))}</div>
        )}
      </div>
    </div>
  );
};
