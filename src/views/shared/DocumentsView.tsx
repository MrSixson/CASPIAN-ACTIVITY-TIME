import React, { useMemo, useState } from 'react';
import { Download, Eye, FileText, Search } from 'lucide-react';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { fetchDocumentBlobUrl } from '../../services/caspianService';
import type { DocumentType, OfficialDocument } from '../../types/caspian';
import { formatTehranDateTime } from '../../utils/tehranDate';
import { CaspianModal, EmptyState } from '../../components/CaspianUI';

const DOC_TYPE_LABELS: Record<DocumentType, string> = {
  MEETING_SUMMARY: 'صورت‌جلسات',
  MANAGEMENT_DECISION: 'مصوبات مدیریتی',
  OFFICIAL_INSTRUCTION: 'دستورالعمل‌های رسمی',
  STAFF_DOCUMENT: 'اسناد کادر',
  INTERNAL_REPORT: 'گزارش‌های داخلی',
};

export const DocumentsView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | DocumentType>('ALL');
  const [previewDoc, setPreviewDoc] = useState<OfficialDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.documents.filter((d) => {
      if (typeFilter !== 'ALL' && d.docType !== typeFilter) return false;
      if (!q) return true;
      return d.title.toLowerCase().includes(q) || (d.description || '').toLowerCase().includes(q);
    });
  }, [data.documents, search, typeFilter]);

  const handleOpenPreview = async (docItem: OfficialDocument) => {
    setPreviewDoc(docItem);
    setLoadingPdf(true);
    setPreviewUrl(null);
    try {
      const url = await fetchDocumentBlobUrl(docItem);
      setPreviewUrl(url);
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleDownload = async (docItem: OfficialDocument) => {
    const url = await fetchDocumentBlobUrl(docItem);
    const a = document.createElement('a');
    a.href = url;
    a.download = docItem.fileName || `${docItem.title}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">کتابخانه اسناد رسمی و PDF</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            دسترسی به دستورالعمل‌ها، مصوبات مدیریتی و خلاصه جلسات کاسپین
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#9AA4B2] absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی سند..."
              className="rounded-xl bg-[#0B1220] border border-white/10 pr-9 pl-4 py-2 text-xs text-white focus:outline-none focus:border-[#F4C96B]"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | DocumentType)}
            className="rounded-xl bg-[#0B1220] border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#F4C96B]"
          >
            <option value="ALL">همه دسته‌ها</option>
            {Object.entries(DOC_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="سندی در کتابخانه موجود نیست"
          description="اسناد آپلودشده توسط بنیان‌گذار و مدیران مجاز در این بخش نمایش داده می‌شوند."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((docItem) => {
            const dt = formatTehranDateTime(docItem.createdAt);
            return (
              <div key={docItem.id} className="caspian-surface caspian-card-hover rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#9AA4B2]">
                    <span className="text-[#F4C96B] font-semibold">
                      {DOC_TYPE_LABELS[docItem.docType]}
                    </span>
                    <span className="font-mono-tabular">
                      {(docItem.fileSizeBytes / 1024).toFixed(0)} KB
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#287BFF] shrink-0" />
                    <span className="truncate">{docItem.title}</span>
                  </h3>
                  <p className="text-xs text-[#9AA4B2] line-clamp-2">{docItem.description || docItem.fileName}</p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#9AA4B2]">
                    {docItem.uploadedByName} · {dt.jalali}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(docItem)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#287BFF]/20 hover:bg-[#287BFF]/30 text-xs text-blue-200 font-medium transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>پیش‌نمایش</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(docItem)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>دانلود</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CaspianModal
        open={Boolean(previewDoc)}
        onClose={() => {
          setPreviewDoc(null);
          setPreviewUrl(null);
        }}
        title={previewDoc?.title || 'پیش‌نمایش سند PDF'}
        subtitle={previewDoc?.fileName}
        maxWidthClass="max-w-5xl"
      >
        {loadingPdf ? (
          <div className="h-[65vh] flex items-center justify-center text-xs text-[#9AA4B2]">
            در حال بارگذاری فایل PDF...
          </div>
        ) : previewUrl ? (
          <iframe
            title={previewDoc?.title || 'PDF Preview'}
            src={previewUrl}
            className="w-full h-[70vh] rounded-xl border border-white/10 bg-white"
          />
        ) : (
          <div className="h-40 flex items-center justify-center text-xs text-red-300">
            امکان نمایش مستقیم این فایل وجود ندارد. از دکمه دانلود استفاده کنید.
          </div>
        )}
      </CaspianModal>
    </div>
  );
};
