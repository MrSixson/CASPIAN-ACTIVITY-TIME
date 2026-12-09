import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  ImagePlus,
  Send,
  Ticket as TicketIcon,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { submitActivityReport } from '../../services/caspianService';
import { ACTIVITY_CATEGORIES } from '../../types/caspian';
import { compressImageToDataUrl, type CompressedImageProof } from '../../utils/imageProof';
import {
  formatMinutesToHoursText,
  getTehranTodayGregorian,
  timeStringToMinutes,
  toJalaliDate,
} from '../../utils/tehranDate';
import { ActivityStatusBadge, EmptyState } from '../../components/CaspianUI';

export const MyActivityView: React.FC<{
  data: CaspianDataState;
  onNavigate?: (page: string) => void;
}> = ({ data, onNavigate }) => {
  const { staffProfile, isFounder, systemSettings } = useAuth();
  const [dateGregorian, setDateGregorian] = useState(getTehranTodayGregorian());
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('17:00');
  const [category, setCategory] = useState(ACTIVITY_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState('');
  const [proof, setProof] = useState<CompressedImageProof | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isMemberOnly = !isFounder && staffProfile?.rankId === 'member';

  const computedDuration = useMemo(() => {
    const s = timeStringToMinutes(startTime);
    const e = timeStringToMinutes(endTime);
    if (s < 0 || e < 0 || e <= s) return 0;
    return e - s;
  }, [startTime, endTime]);

  const myReports = useMemo(
    () => data.reports.filter((r) => r.userId === staffProfile?.uid),
    [data.reports, staffProfile?.uid],
  );

  const dailyReq = systemSettings?.dailyRequiredMinutes ?? 180;
  const todayApproved = useMemo(
    () =>
      myReports
        .filter(
          (r) =>
            r.dateGregorian === getTehranTodayGregorian() &&
            (r.status === 'APPROVED' || r.status === 'VERIFIED_BY_FOUNDER'),
        )
        .reduce((sum, r) => sum + r.durationMinutes, 0),
    [myReports],
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setProof(compressed);
    } catch (err) {
      setProof(null);
      setErrorMsg(err instanceof Error ? err.message : 'خطا در پردازش تصویر مدرک TeamSpeak.');
    } finally {
      setCompressing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!proof) {
      setErrorMsg('آپلود عکس مدرک آنلاین بودن در TeamSpeak الزامی است و بدون آن ثبت فعالیت انجام نمی‌شود.');
      return;
    }

    setSubmitting(true);
    try {
      const code = await submitActivityReport({
        user: staffProfile,
        dateGregorian,
        startTime,
        endTime,
        category,
        description,
        evidence,
        proof,
      });
      setSuccessMsg(
        `گزارش فعالیت با شناسه ${code} و عکس مدرک TeamSpeak با موفقیت ثبت شد و برای بررسی Caspian Founder ارسال گردید.`,
      );
      setDescription('');
      setEvidence('');
      setProof(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ثبت گزارش فعالیت.');
    } finally {
      setSubmitting(false);
    }
  };

  if (isMemberOnly) {
    return (
      <div className="caspian-surface caspian-gold-ring rounded-2xl p-8 text-center space-y-4 max-w-2xl mx-auto">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-[#F4C96B]/15 border border-[#F4C96B]/40 flex items-center justify-center text-[#F4C96B]">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-white">ثبت فعالیت برای رنک Member فعال نیست</h2>
        <p className="text-xs text-[#9AA4B2] leading-relaxed">
          حساب شما در حال حاضر دارای رنک پیش‌فرض «ممبر» است. برای ثبت فعالیت روزانه، ابتدا باید از بخش
          تیکت درخواست ثبت رنک باز کنید تا افراد های‌رنک رنک کادر شما را ثبت نمایند.
        </p>
        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('member_onboarding')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition"
          >
            <TicketIcon className="w-4 h-4" />
            <span>باز کردن تیکت درخواست ثبت رنک</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">ثبت و پیگیری فعالیت روزانه</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            تاریخ انتخاب‌شده به شمسی:{' '}
            <span className="text-[#F4C96B] font-mono-tabular">{toJalaliDate(dateGregorian)}</span>
            <span className="mx-2">·</span>
            مجموع ساعات تأییدشده امروز:{' '}
            <span className="text-white font-semibold">{formatMinutesToHoursText(todayApproved)}</span> از{' '}
            {formatMinutesToHoursText(dailyReq)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Submission Form */}
        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 caspian-surface rounded-2xl p-6 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h2 className="text-sm font-bold text-white">ثبت گزارش فعالیت جدید</h2>
            <span className="text-xs font-mono-tabular text-[#F4C96B]">
              مدت: {computedDuration > 0 ? formatMinutesToHoursText(computedDuration) : 'نامعتبر'}
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs text-[#9AA4B2]">تاریخ فعالیت (میلادی / معادل شمسی)</label>
            <input
              type="date"
              required
              dir="ltr"
              value={dateGregorian}
              onChange={(e) => setDateGregorian(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs text-[#9AA4B2]">ساعت شروع (تهران)</label>
              <input
                type="time"
                required
                dir="ltr"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white font-mono-tabular focus:outline-none focus:border-[#F4C96B]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs text-[#9AA4B2]">ساعت پایان (تهران)</label>
              <input
                type="time"
                required
                dir="ltr"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white font-mono-tabular focus:outline-none focus:border-[#F4C96B]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-[#9AA4B2]">دسته‌بندی فعالیت</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
            >
              {ACTIVITY_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-[#9AA4B2]">شرح کامل فعالیت انجام‌شده</label>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="توضیح دقیق وظایف انجام‌شده، رسیدگی به تیکت‌ها، نظارت در سرور یا پشتیبانی..."
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]"
            />
          </div>

          {/* Mandatory TeamSpeak Screenshot Upload */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#F4C96B]" />
                <span>عکس مدرک آنلاین بودن در TeamSpeak</span>
                <span className="text-red-400">* (اجباری)</span>
              </label>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            {!proof ? (
              <button
                type="button"
                disabled={compressing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-xl border-2 border-dashed border-[#F4C96B]/40 hover:border-[#F4C96B] bg-[#070B12]/70 p-4 text-center space-y-2 transition group"
              >
                <div className="w-10 h-10 mx-auto rounded-xl bg-[#F4C96B]/10 flex items-center justify-center text-[#F4C96B] group-hover:scale-105 transition">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <div className="text-xs font-semibold text-white">
                  {compressing ? 'در حال پردازش و بهینه‌سازی تصویر...' : 'انتخاب و آپلود اسکرین‌شات TeamSpeak'}
                </div>
                <div className="text-[11px] text-[#9AA4B2]">
                  فرمت‌های مجاز: PNG، JPG، WEBP · بدون این مدرک امکان ثبت فعالیت وجود ندارد
                </div>
              </button>
            ) : (
              <div className="rounded-xl bg-[#070B12] border border-emerald-500/40 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs text-emerald-300 truncate" dir="ltr">
                      {proof.fileName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProof(null)}
                    className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300 transition"
                    title="حذف و انتخاب تصویر دیگر"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <img
                  src={proof.imageDataUrl}
                  alt="پیش‌نمایش مدرک TeamSpeak"
                  className="w-full max-h-44 object-contain rounded-lg border border-white/10 bg-black/40"
                />
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs text-[#9AA4B2]">لینک یا شماره تیکت مکمل (اختیاری)</label>
            <input
              type="text"
              dir="ltr"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              placeholder="شماره تیکت یا لاگ تکمیلی..."
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#287BFF]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || compressing || computedDuration < 5 || !proof}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed transition"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting
                ? 'در حال ارسال و بارگذاری مدرک...'
                : !proof
                  ? 'ابتدا عکس مدرک TeamSpeak را آپلود کنید'
                  : 'ارسال گزارش فعالیت'}
            </span>
          </button>
        </motion.form>

        {/* Recent Submissions List */}
        <div className="lg:col-span-3 caspian-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#287BFF]" />
              <span>گزارش‌های اخیر شما</span>
            </h2>
            <span className="text-xs text-[#9AA4B2] tabular-nums">{myReports.length} گزارش</span>
          </div>

          {myReports.length === 0 ? (
            <EmptyState
              title="هیچ فعالیتی ثبت نشده است"
              description="پس از آپلود عکس مدرک TeamSpeak و ارسال گزارش از فرم مقابل، وضعیت تأیید آن توسط Caspian Founder در این بخش نمایش داده می‌شود."
            />
          ) : (
            <div className="space-y-3">
              {myReports.slice(0, 10).map((report) => (
                <div
                  key={report.id}
                  className="p-4 rounded-xl bg-[#070B12]/70 border border-white/10 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono-tabular text-[#F4C96B] font-semibold">
                        {report.reportCode}
                      </span>
                      <span className="text-[#9AA4B2]">·</span>
                      <span className="text-white">{report.category}</span>
                      {report.hasTeamSpeakProof && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-300">
                          <Camera className="w-3 h-3" />
                          <span>مدرک TS</span>
                        </span>
                      )}
                    </div>
                    <ActivityStatusBadge status={report.status} />
                  </div>
                  <p className="text-xs text-[#9AA4B2] leading-relaxed">{report.description}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9AA4B2] pt-1 border-t border-white/[0.06]">
                    <span className="tabular-nums">
                      {report.dateJalali || toJalaliDate(report.dateGregorian)} ({report.dateGregorian})
                    </span>
                    <span className="font-mono-tabular" dir="ltr">
                      {report.startTime} → {report.endTime} ({formatMinutesToHoursText(report.durationMinutes)})
                    </span>
                  </div>
                  {(report.reviewComment || report.founderComment) && (
                    <div
                      className={`text-[11px] rounded-lg p-2.5 border ${
                        report.status === 'REJECTED'
                          ? 'text-red-200 bg-red-500/10 border-red-500/30'
                          : 'text-blue-200 bg-[#287BFF]/10 border-[#287BFF]/25'
                      }`}
                    >
                      {report.founderComment
                        ? `یادداشت بنیان‌گذار: ${report.founderComment}`
                        : `یادداشت بررسی‌کننده (${report.reviewerName}): ${report.reviewComment}`}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
