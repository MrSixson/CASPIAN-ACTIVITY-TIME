import React, { useMemo, useState } from 'react';
import { Camera, History, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { fetchActivityProof, fetchVerificationHistory } from '../../services/caspianService';
import type {
  ActivityProof,
  ActivityReport,
  ActivityStatus,
  ActivityVerificationRecord,
} from '../../types/caspian';
import { formatMinutesToHoursText, formatTehranDateTime, toJalaliDate } from '../../utils/tehranDate';
import { ActivityStatusBadge, CaspianModal, EmptyState } from '../../components/CaspianUI';

export const ActivityHistoryView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ActivityStatus>('ALL');
  const [selectedReport, setSelectedReport] = useState<ActivityReport | null>(null);
  const [historyItems, setHistoryItems] = useState<ActivityVerificationRecord[]>([]);
  const [proof, setProof] = useState<ActivityProof | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.reports.filter((r) => {
      if (r.userId !== staffProfile?.uid) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.reportCode.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        (r.dateJalali || '').includes(q)
      );
    });
  }, [data.reports, staffProfile?.uid, search, statusFilter]);

  const openTrail = async (report: ActivityReport) => {
    setSelectedReport(report);
    setProof(null);
    setLoadingHistory(true);
    try {
      const [records, loadedProof] = await Promise.all([
        fetchVerificationHistory(report.id) as Promise<ActivityVerificationRecord[]>,
        report.hasTeamSpeakProof ? fetchActivityProof(report.id).catch(() => null) : Promise.resolve(null),
      ]);
      setHistoryItems(records);
      setProof(loadedProof);
    } finally {
      setLoadingHistory(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">تاریخچه کامل فعالیت‌ها</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            تمامی گزارش‌های ثبت‌شده همراه با مدرک TeamSpeak و وضعیت تأیید Caspian Founder
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#9AA4B2] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو شناسه، شرح یا تاریخ..."
              className="rounded-xl bg-[#0B1220] border border-white/10 pr-9 pl-4 py-2 text-xs text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ActivityStatus)}
            className="rounded-xl bg-[#0B1220] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F4C96B]"
          >
            <option value="ALL">همه وضعیت‌ها</option>
            <option value="PENDING">در انتظار بررسی</option>
            <option value="UNDER_REVIEW">در حال بررسی</option>
            <option value="APPROVED">تأیید مدیریت</option>
            <option value="VERIFIED_BY_FOUNDER">تأیید بنیان‌گذار</option>
            <option value="REJECTED">رد شده</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="گزارشی مطابق فیلتر یافت نشد"
          description="عبارت جستجو یا فیلتر وضعیت را تغییر دهید تا سوابق فعالیت نمایش داده شوند."
        />
      ) : (
        <div className="caspian-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white/[0.03] border-b border-white/10 text-[#9AA4B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">شناسه</th>
                  <th className="px-4 py-3 font-medium">تاریخ (شمسی / میلادی)</th>
                  <th className="px-4 py-3 font-medium">دسته‌بندی</th>
                  <th className="px-4 py-3 font-medium">بازه زمانی</th>
                  <th className="px-4 py-3 font-medium">مدت</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">سوابق و مدرک</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-white/[0.03] transition">
                    <td className="px-4 py-3 font-mono-tabular text-[#F4C96B]">{r.reportCode}</td>
                    <td className="px-4 py-3 tabular-nums">
                      {r.dateJalali || toJalaliDate(r.dateGregorian)} ·{' '}
                      <span className="text-[#9AA4B2]">{r.dateGregorian}</span>
                    </td>
                    <td className="px-4 py-3 text-white">{r.category}</td>
                    <td className="px-4 py-3 font-mono-tabular text-[#9AA4B2]" dir="ltr">
                      {r.startTime} - {r.endTime}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-white">
                      {formatMinutesToHoursText(r.durationMinutes)}
                    </td>
                    <td className="px-4 py-3">
                      <ActivityStatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openTrail(r)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white transition"
                      >
                        <History className="w-3.5 h-3.5 text-[#287BFF]" />
                        <span>مدرک و تاریخچه</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CaspianModal
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={`جزئیات و تاریخچه گزارش ${selectedReport?.reportCode || ''}`}
        subtitle={selectedReport?.description}
      >
        {loadingHistory ? (
          <div className="py-8 text-center text-xs text-[#9AA4B2]">در حال بارگذاری مدرک و سوابق...</div>
        ) : (
          <div className="space-y-4">
            {proof && (
              <div className="p-3 rounded-xl bg-[#070B12] border border-emerald-500/30 space-y-2">
                <div className="flex items-center justify-between text-xs text-emerald-300">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Camera className="w-3.5 h-3.5" />
                    <span>مدرک آنلاین بودن در TeamSpeak</span>
                  </span>
                  <span className="text-[11px] font-mono-tabular text-[#9AA4B2]" dir="ltr">
                    {proof.fileName}
                  </span>
                </div>
                <img
                  src={proof.imageDataUrl}
                  alt="مدرک TeamSpeak"
                  className="w-full max-h-64 object-contain rounded-lg border border-white/10 bg-black/50"
                />
              </div>
            )}

            {historyItems.length === 0 ? (
              <div className="py-4 text-center text-xs text-[#9AA4B2]">موردی ثبت نشده است.</div>
            ) : (
              <div className="space-y-3">
                {historyItems.map((h) => {
                  const dt = formatTehranDateTime(h.timestamp);
                  return (
                    <div
                      key={h.id}
                      className="p-3.5 rounded-xl bg-[#070B12] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-white">
                          {h.actorName} · <span className="text-[#F4C96B]">{h.action}</span>
                        </div>
                        {h.comment && <p className="text-xs text-[#9AA4B2]">{h.comment}</p>}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-[#9AA4B2]">
                        {dt.jalali} · {dt.time}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </CaspianModal>
    </div>
  );
};
