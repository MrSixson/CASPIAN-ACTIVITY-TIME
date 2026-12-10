import React, { useEffect, useState } from 'react';
import {
  CalendarPlus,
  Edit3,
  FileUp,
  Megaphone,
  Save,
  Search,
  Shield,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import {
  deleteAnnouncement,
  deleteMeeting,
  deleteOfficialDocument,
  fetchAuditLogs,
  fetchInvitationCode,
  publishAnnouncement,
  saveMeeting,
  updateSystemSettings,
  uploadOfficialDocument,
} from '../../services/caspianService';
import type {
  AnnouncementAudience,
  AnnouncementPriority,
  AuditLog,
  DocumentType,
  Meeting,
  MeetingStatus,
} from '../../types/caspian';
import { formatTehranDateTime, getTehranTodayGregorian, toJalaliDate } from '../../utils/tehranDate';
import { CaspianModal, EmptyState } from '../../components/CaspianUI';

export const MeetingManagementView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Meeting | null>(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    dateGregorian: getTehranTodayGregorian(),
    timeTehran: '21:00',
    durationMinutes: 60,
    platform: 'TeamSpeak / Discord',
    meetingLink: '',
    status: 'SCHEDULED' as MeetingStatus,
    participantIds: [] as string[],
  });

  const approvedUsers = data.users.filter((u) => u.status === 'APPROVED');

  const openNew = () => {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      dateGregorian: getTehranTodayGregorian(),
      timeTehran: '21:00',
      durationMinutes: 60,
      platform: 'TeamSpeak Caspian',
      meetingLink: '',
      status: 'SCHEDULED',
      participantIds: approvedUsers.map((u) => u.uid),
    });
    setModalOpen(true);
  };

  const openEdit = (m: Meeting) => {
    setEditing(m);
    setForm({
      title: m.title,
      description: m.description || '',
      dateGregorian: m.dateGregorian,
      timeTehran: m.timeTehran,
      durationMinutes: m.durationMinutes,
      platform: m.platform,
      meetingLink: m.meetingLink || '',
      status: m.status,
      participantIds: m.participantIds,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    await saveMeeting({
      actor: staffProfile,
      meeting: { ...(editing ? { id: editing.id } : {}), ...form },
      allUsers: data.users,
      isNew: !editing,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">برنامه‌ریزی و مدیریت جلسات</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            با ایجاد جلسه، اعلان رسمی به‌صورت خودکار برای تمام شرکت‌کنندگان انتخاب‌شده ارسال می‌شود.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>ایجاد جلسه جدید</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.meetings.map((m) => (
          <div key={m.id} className="caspian-surface rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">{m.title}</h3>
                <div className="text-xs font-mono-tabular text-[#9AA4B2] mt-1">
                  {m.dateJalali || toJalaliDate(m.dateGregorian)} · {m.timeTehran} · {m.durationMinutes} دقیقه
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(m)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#F4C96B]"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => staffProfile && deleteMeeting(staffProfile, m)}
                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-xs text-[#9AA4B2]">{m.description || '—'}</p>
            <div className="text-[11px] text-[#9AA4B2] flex justify-between pt-2 border-t border-white/10">
              <span>بستر: {m.platform}</span>
              <span>مدعوین: {m.participantIds.length} نفر · وضعیت: {m.status}</span>
            </div>
          </div>
        ))}
      </div>

      <CaspianModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'ویرایش جلسه' : 'برنامه‌ریزی جلسه جدید'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">عنوان جلسه</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">تاریخ</label>
              <input
                type="date"
                required
                dir="ltr"
                value={form.dateGregorian}
                onChange={(e) => setForm((p) => ({ ...p, dateGregorian: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">ساعت (تهران)</label>
              <input
                type="time"
                required
                dir="ltr"
                value={form.timeTehran}
                onChange={(e) => setForm((p) => ({ ...p, timeTehran: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">مدت (دقیقه)</label>
              <input
                type="number"
                min={5}
                max={600}
                value={form.durationMinutes}
                onChange={(e) => setForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">بستر برگزاری</label>
              <input
                type="text"
                required
                value={form.platform}
                onChange={(e) => setForm((p) => ({ ...p, platform: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">وضعیت جلسه</label>
              <select
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as MeetingStatus }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              >
                <option value="SCHEDULED">برنامه‌ریزی‌شده</option>
                <option value="IN_PROGRESS">در حال برگزاری</option>
                <option value="COMPLETED">برگزارشده</option>
                <option value="CANCELLED">لغوشده</option>
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">لینک جلسه (اختیاری)</label>
            <input
              type="url"
              dir="ltr"
              value={form.meetingLink}
              onChange={(e) => setForm((p) => ({ ...p, meetingLink: e.target.value }))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">دستور جلسه</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">
              شرکت‌کنندگان ({form.participantIds.length} نفر انتخاب‌شده)
            </label>
            <div className="grid grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2.5 rounded-xl bg-[#070B12] border border-white/10">
              {approvedUsers.map((u) => (
                <label key={u.uid} className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.participantIds.includes(u.uid)}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        participantIds: e.target.checked
                          ? [...p.participantIds, u.uid]
                          : p.participantIds.filter((id) => id !== u.uid),
                      }))
                    }
                  />
                  <span>{u.firstName} {u.lastName}</span>
                </label>
              ))}
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm"
          >
            ثبت و اطلاع‌رسانی به شرکت‌کنندگان
          </button>
        </form>
      </CaspianModal>
    </div>
  );
};

export const DocumentManagementView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [docType, setDocType] = useState<DocumentType>('OFFICIAL_INSTRUCTION');
  const [associatedMeetingId, setAssociatedMeetingId] = useState('');
  const [allowedRankIds, setAllowedRankIds] = useState<string[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile || !file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      await uploadOfficialDocument({
        actor: staffProfile,
        title,
        description,
        docType,
        associatedMeetingId: associatedMeetingId || undefined,
        allowedRankIds,
        file,
      });
      setTitle('');
      setDescription('');
      setFile(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در آپلود PDF.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">مدیریت اسناد رسمی و PDF</h1>
        <p className="text-xs text-[#9AA4B2] mt-1">
          بارگذاری فایل‌های PDF معتبر با تعیین سطح دسترسی بر اساس رنک سازمانی
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleUpload} className="caspian-surface rounded-2xl p-5 space-y-3.5 h-fit">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <FileUp className="w-4 h-4 text-[#F4C96B]" />
            <span>آپلود سند جدید (PDF)</span>
          </h2>
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}
          <input
            type="text"
            required
            placeholder="عنوان سند"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          />
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value as DocumentType)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="MEETING_SUMMARY">خلاصه جلسات</option>
            <option value="MANAGEMENT_DECISION">مصوبات مدیریت</option>
            <option value="OFFICIAL_INSTRUCTION">دستورالعمل رسمی</option>
            <option value="STAFF_DOCUMENT">سند کادر</option>
            <option value="INTERNAL_REPORT">گزارش داخلی</option>
          </select>
          <select
            value={associatedMeetingId}
            onChange={(e) => setAssociatedMeetingId(e.target.value)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="">ارتباط با جلسه (اختیاری)</option>
            {data.meetings.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <textarea
            rows={2}
            placeholder="توضیحات سند..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          />
          <div className="space-y-1">
            <label className="text-[11px] text-[#9AA4B2]">
              رنک‌های مجاز (اگر خالی باشد برای همه کادر قابل مشاهده است)
            </label>
            <div className="grid grid-cols-2 gap-1.5 max-h-28 overflow-y-auto p-2 rounded-xl bg-[#070B12] border border-white/10">
              {data.roles.map((r) => (
                <label key={r.id} className="flex items-center gap-1.5 text-[11px] text-white">
                  <input
                    type="checkbox"
                    checked={allowedRankIds.includes(r.id)}
                    onChange={(e) =>
                      setAllowedRankIds((p) =>
                        e.target.checked ? [...p, r.id] : p.filter((x) => x !== r.id),
                      )
                    }
                  />
                  <span className="truncate">{r.nameFa}</span>
                </label>
              ))}
            </div>
          </div>
          <input
            type="file"
            required
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="w-full text-xs text-[#9AA4B2]"
          />
          <button
            type="submit"
            disabled={uploading || !file}
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
          >
            {uploading ? 'در حال آپلود...' : 'بارگذاری سند PDF'}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          {data.documents.map((docItem) => (
            <div
              key={docItem.id}
              className="caspian-surface rounded-2xl p-4 flex items-center justify-between gap-4"
            >
              <div>
                <div className="text-sm font-bold text-white">{docItem.title}</div>
                <div className="text-[11px] text-[#9AA4B2] mt-1">
                  {docItem.fileName} · {(docItem.fileSizeBytes / 1024).toFixed(0)} KB · بارگذاری توسط{' '}
                  {docItem.uploadedByName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => staffProfile && deleteOfficialDocument(staffProfile, docItem)}
                className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AnnouncementManagementView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('NORMAL');
  const [targetAudience, setTargetAudience] = useState<AnnouncementAudience>('ALL_STAFF');
  const [targetDepartmentId, setTargetDepartmentId] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [publishing, setPublishing] = useState(false);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    setPublishing(true);
    try {
      await publishAnnouncement({
        actor: staffProfile,
        title,
        description,
        priority,
        targetAudience,
        targetDepartmentId: targetAudience === 'DEPARTMENT' ? targetDepartmentId : undefined,
        attachmentUrl: attachmentUrl || undefined,
        targetUsers: data.users,
      });
      setTitle('');
      setDescription('');
      setAttachmentUrl('');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">انتشار و مدیریت اطلاعیه‌ها</h1>
        <p className="text-xs text-[#9AA4B2] mt-1">
          انتشار اطلاعیه‌های رسمی همراه با ارسال اعلان فوری به مخاطبان هدف
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handlePublish} className="caspian-surface rounded-2xl p-5 space-y-3.5 h-fit">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-[#F4C96B]" />
            <span>اطلاعیه جدید</span>
          </h2>
          <input
            type="text"
            required
            placeholder="عنوان اطلاعیه"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="NORMAL">عادی (NORMAL)</option>
            <option value="IMPORTANT">مهم (IMPORTANT)</option>
            <option value="URGENT">فوری (URGENT)</option>
          </select>
          <select
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value as AnnouncementAudience)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="ALL_STAFF">تمام اعضای کادر</option>
            <option value="MANAGEMENT">فقط تیم مدیریت</option>
            <option value="DEPARTMENT">دپارتمان مشخص</option>
          </select>
          {targetAudience === 'DEPARTMENT' && (
            <select
              value={targetDepartmentId}
              onChange={(e) => setTargetDepartmentId(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
            >
              <option value="">انتخاب دپارتمان...</option>
              {data.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameFa}
                </option>
              ))}
            </select>
          )}
          <textarea
            required
            rows={4}
            placeholder="متن کامل اطلاعیه..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          />
          <input
            type="url"
            dir="ltr"
            placeholder="لینک پیوست (اختیاری)"
            value={attachmentUrl}
            onChange={(e) => setAttachmentUrl(e.target.value)}
            className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
          />
          <button
            type="submit"
            disabled={publishing}
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
          >
            {publishing ? 'در حال انتشار...' : 'انتشار اطلاعیه و ارسال اعلان'}
          </button>
        </form>

        <div className="lg:col-span-2 space-y-3">
          {data.announcements.map((a) => (
            <div key={a.id} className="caspian-surface rounded-2xl p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-white">{a.title}</div>
                <p className="text-xs text-[#9AA4B2] line-clamp-2">{a.description}</p>
                <div className="text-[11px] text-[#9AA4B2]">
                  اولویت: {a.priority} · مخاطب: {a.targetAudience}
                </div>
              </div>
              <button
                type="button"
                onClick={() => staffProfile && deleteAnnouncement(staffProfile, a)}
                className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAuditLogs(150)
      .then(setLogs)
      .finally(() => setLoading(false));
  }, []);

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.actorName.toLowerCase().includes(q) ||
      l.action.toLowerCase().includes(q) ||
      l.details.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#F4C96B]" />
            <span>گزارش‌های ممیزی امنیتی (Audit Logs)</span>
          </h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            تاریخچه تغییرناپذیر ورودها، تغییر رنک‌ها، بررسی فعالیت‌ها و اقدامات مدیریتی
          </p>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#9AA4B2] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجو در رویدادها..."
            className="rounded-xl bg-[#0B1220] border border-white/10 pr-9 pl-4 py-2 text-xs text-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-[#9AA4B2]">در حال بارگذاری لاگ‌های ممیزی...</div>
      ) : filtered.length === 0 ? (
        <EmptyState title="رویدادی یافت نشد" description="سابقه عملیات ثبت‌شده مطابق جستجو وجود ندارد." />
      ) : (
        <div className="caspian-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white/[0.03] border-b border-white/10 text-[#9AA4B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">زمان (تهران)</th>
                  <th className="px-4 py-3 font-medium">عامل</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                  <th className="px-4 py-3 font-medium">منبع</th>
                  <th className="px-4 py-3 font-medium">جزئیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((l) => {
                  const dt = formatTehranDateTime(l.timestamp);
                  return (
                    <tr key={l.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-mono-tabular text-[#9AA4B2]">
                        {dt.jalali} {dt.time}
                      </td>
                      <td className="px-4 py-3 font-semibold text-white">{l.actorName}</td>
                      <td className="px-4 py-3 font-mono-tabular text-[#F4C96B]">{l.action}</td>
                      <td className="px-4 py-3 font-mono-tabular text-[#287BFF]">{l.targetType}</td>
                      <td className="px-4 py-3 text-white/90">{l.details}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const SystemSettingsView: React.FC = () => {
  const { staffProfile, systemSettings, isFounder } = useAuth();
  const [dailyHours, setDailyHours] = useState((systemSettings?.dailyRequiredMinutes ?? 180) / 60);
  const [weeklyHours, setWeeklyHours] = useState((systemSettings?.weeklyRequiredMinutes ?? 1260) / 60);
  const [requireCode, setRequireCode] = useState(systemSettings?.requireInvitationCode ?? false);
  const [defaultCode, setDefaultCode] = useState('');
  const [reminderMins, setReminderMins] = useState(systemSettings?.autoReminderMinutes ?? 30);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!systemSettings) return;
    setDailyHours(systemSettings.dailyRequiredMinutes / 60);
    setWeeklyHours(systemSettings.weeklyRequiredMinutes / 60);
    setRequireCode(systemSettings.requireInvitationCode);
    setReminderMins(systemSettings.autoReminderMinutes ?? 30);
  }, [systemSettings]);

  useEffect(() => {
    if (!isFounder) return;
    let active = true;
    fetchInvitationCode()
      .then((code) => {
        if (active) setDefaultCode(code);
      })
      .catch(() => {
        if (active) setDefaultCode('');
      });
    return () => {
      active = false;
    };
  }, [isFounder]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    setSaving(true);
    setMsg(null);
    try {
      await updateSystemSettings({
        actor: staffProfile,
        dailyRequiredMinutes: Math.round(dailyHours * 60),
        weeklyRequiredMinutes: Math.round(weeklyHours * 60),
        requireInvitationCode: requireCode,
        defaultInvitationCode: defaultCode,
        autoReminderMinutes: reminderMins,
      });
      setMsg('تنظیمات کلان سامانه با موفقیت ذخیره شد.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-white">تنظیمات کلان سامانه</h1>
        <p className="text-xs text-[#9AA4B2] mt-1">
          پیکربندی حدنصاب ساعات فعالیت روزانه و هفتگی، کد دعوت ثبت‌نام و یادآورهای خودکار
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
          {msg}
        </div>
      )}

      <form onSubmit={handleSave} className="caspian-surface rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">حداقل فعالیت روزانه (ساعت)</label>
            <input
              type="number"
              step="0.5"
              min={0.5}
              max={12}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white font-mono-tabular"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">حداقل فعالیت هفتگی (ساعت)</label>
            <input
              type="number"
              step="1"
              min={1}
              max={84}
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white font-mono-tabular"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">یادآور خودکار پیش از جلسه (دقیقه)</label>
            <input
              type="number"
              min={5}
              max={240}
              value={reminderMins}
              onChange={(e) => setReminderMins(Number(e.target.value))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white font-mono-tabular"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">منطقه زمانی رسمی</label>
            <input
              type="text"
              disabled
              dir="ltr"
              value="Asia/Tehran"
              className="w-full rounded-xl bg-[#070B12]/60 border border-white/10 px-3.5 py-2 text-sm text-[#9AA4B2] font-mono-tabular"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-white/10 space-y-3">
          {isFounder ? (
            <>
              <label className="flex items-center justify-between text-xs text-white cursor-pointer">
                <span>الزام کد دعوت (Invitation Code) هنگام ثبت‌نام کادر جدید</span>
                <input
                  type="checkbox"
                  checked={requireCode}
                  onChange={(e) => setRequireCode(e.target.checked)}
                />
              </label>
              <div className="space-y-1">
                <label className="text-xs text-[#9AA4B2]">کد دعوت فعال (فقط بنیان‌گذار)</label>
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={defaultCode}
                  onChange={(e) => setDefaultCode(e.target.value)}
                  className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2 text-sm text-white font-mono-tabular"
                />
                <p className="text-[11px] text-[#9AA4B2]">این مقدار فقط از سند محرمانه سمت سرور خوانده می‌شود و در تنظیمات عمومی نمایش داده نمی‌شود.</p>
              </div>
            </>
          ) : (
            <p className="text-xs text-[#9AA4B2]">
              وضعیت کد دعوت فقط توسط بنیان‌گذار قابل مشاهده و تغییر است.
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات سامانه'}</span>
        </button>
      </form>
    </div>
  );
};
