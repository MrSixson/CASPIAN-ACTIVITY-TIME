import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ClipboardList,
  Lock,
  MessageCircle,
  Plus,
  Send,
  ShieldCheck,
  Ticket as TicketIcon,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import {
  assignRankFromTicket,
  createTicket,
  fetchTicketMessages,
  replyToTicket,
  updateTicketStatus,
} from '../../services/caspianService';
import type { Ticket, TicketMessage, TicketStatus, TicketType } from '../../types/caspian';
import { formatTehranDateTime } from '../../utils/tehranDate';
import { CaspianModal, EmptyState, StaffAvatar } from '../../components/CaspianUI';

const TICKET_TYPE_LABELS: Record<TicketType, string> = {
  RANK_REQUEST: 'درخواست ثبت رنک کادر',
  SUPPORT: 'پشتیبانی و راهنمایی',
  ACTIVITY_ISSUE: 'پیگیری گزارش فعالیت',
  OTHER: 'سایر موارد',
};

const TICKET_STATUS_META: Record<TicketStatus, { label: string; cls: string }> = {
  OPEN: {
    label: 'باز (در انتظار پاسخ)',
    cls: 'bg-[#F4C96B]/15 text-[#F4C96B] border-[#F4C96B]/40',
  },
  IN_PROGRESS: {
    label: 'در حال بررسی مدیریت',
    cls: 'bg-[#287BFF]/15 text-blue-300 border-[#287BFF]/40',
  },
  RESOLVED: {
    label: 'رسیدگی و حل‌شده',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  },
  CLOSED: {
    label: 'بسته‌شده',
    cls: 'bg-white/5 text-[#9AA4B2] border-white/15',
  },
};

export const TicketStatusBadge: React.FC<{ status: TicketStatus }> = ({ status }) => {
  const meta = TICKET_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
};

export const MemberOnboardingView: React.FC<{
  data: CaspianDataState;
  onNavigate: (page: string) => void;
}> = ({ data, onNavigate }) => {
  const { staffProfile } = useAuth();
  const [requestedRankId, setRequestedRankId] = useState('helper');
  const [teamspeakUsername, setTeamspeakUsername] = useState(
    staffProfile?.teamspeakUsername || '',
  );
  const [discordUsername, setDiscordUsername] = useState(staffProfile?.discordUsername || '');
  const [inGameName, setInGameName] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const assignableRanks = useMemo(
    () =>
      data.roles.filter(
        (r) => r.id !== 'member' && r.id !== 'founder' && r.id !== 'owner',
      ),
    [data.roles],
  );

  const myRankTickets = useMemo(
    () =>
      data.tickets.filter(
        (t) => t.userId === staffProfile?.uid && t.type === 'RANK_REQUEST',
      ),
    [data.tickets, staffProfile?.uid],
  );

  const hasOpenRankTicket = myRankTickets.some(
    (t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS',
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    setErrorMsg(null);
    setCreatedCode(null);
    setSubmitting(true);
    try {
      const rankObj = data.roles.find((r) => r.id === requestedRankId);
      const { ticketCode } = await createTicket({
        user: staffProfile,
        type: 'RANK_REQUEST',
        title: `درخواست ثبت رنک کادر (${rankObj?.nameFa || requestedRankId})`,
        requestedRankId,
        teamspeakUsername,
        discordUsername,
        inGameName,
        description,
        allUsers: data.users,
      });
      setCreatedCode(ticketCode);
      setDescription('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال تیکت درخواست رنک.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mandatory Explanation Hero */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="caspian-surface caspian-gold-ring rounded-2xl p-6 md:p-7 space-y-5"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#F4C96B]/15 border border-[#F4C96B]/40 flex items-center justify-center text-[#F4C96B] shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-[11px] font-bold text-[#F4C96B]">
                <Lock className="w-3.5 h-3.5" />
                <span>وضعیت حساب فعلی: ممبر (بدون رنک کادر)</span>
              </div>
              <h1 className="text-xl md:text-2xl font-bold text-white">
                تکمیل عضویت کادر و ثبت اجباری تیکت درخواست رنک
              </h1>
              <p className="text-xs text-[#9AA4B2] leading-relaxed max-w-3xl">
                کاربر گرامی <strong className="text-white">{staffProfile?.firstName} {staffProfile?.lastName}</strong>،
                تمامی حساب‌های تازه‌ثبت‌نام‌شده به‌صورت خودکار با رنک پایه <strong className="text-[#F4C96B]">Member</strong> وارد
                سامانه می‌شوند. تا زمانی که یکی از افراد های‌رنک مدیریت (Owner، Manager، Supervisor یا Caspian Founder)
                رنک سازمانی شما را تأیید و ثبت نکند، دسترسی شما به بخش‌های ثبت فعالیت و چت داخلی محدود است.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tickets')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white transition shrink-0"
          >
            <TicketIcon className="w-4 h-4 text-[#287BFF]" />
            <span>مشاهده تیکت‌های من ({data.tickets.length})</span>
          </button>
        </div>

        {/* Mandatory 3-Step Guide */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
          {[
            {
              step: '۱',
              title: 'مشخص‌کردن رنک درخواستی',
              desc: 'رنک واقعی خود در تیم کاسپین (مانند Helper، Trial Admin، Admin و...) و نام کاربری TeamSpeak / Discord را وارد کنید.',
            },
            {
              step: '۲',
              title: 'ارسال تیکت درخواست ثبت رنک',
              desc: 'از طریق فرم اجباری زیر تیکت خود را باز کنید تا اعلان فوری برای Owner، Manager و Supervisor ارسال شود.',
            },
            {
              step: '۳',
              title: 'تأیید های‌رنک و فعال‌سازی پنل',
              desc: 'پس از بررسی و تخصیص رنک توسط مدیریت ارشد، تمام دسترسی‌های ثبت فعالیت با مدرک TeamSpeak و اطلاعیه‌ها باز می‌شود.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="p-4 rounded-xl bg-[#070B12]/80 border border-white/10 space-y-1.5"
            >
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-[#F4C96B]/20 text-[#F4C96B] font-bold text-xs flex items-center justify-center">
                  {item.step}
                </span>
                <h3 className="text-xs font-bold text-white">{item.title}</h3>
              </div>
              <p className="text-[11px] text-[#9AA4B2] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Rank Request Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 caspian-surface rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-[#F4C96B]" />
              <span>فرم باز کردن تیکت درخواست ثبت رنک</span>
            </h2>
            {hasOpenRankTicket && (
              <span className="text-[11px] text-emerald-300 font-semibold">
                شما یک تیکت باز دارید
              </span>
            )}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          {createdCode && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  تیکت درخواست رنک با کد <strong className="font-mono-tabular">{createdCode}</strong> ثبت
                  شد و برای مدیریت ارشد ارسال گردید.
                </span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('tickets')}
                className="px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 font-semibold shrink-0"
              >
                پیگیری تیکت
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-[#9AA4B2]">رنک درخواستی در کادر کاسپین</label>
              <select
                value={requestedRankId}
                onChange={(e) => setRequestedRankId(e.target.value)}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#F4C96B]"
              >
                {assignableRanks.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nameFa}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-[#9AA4B2]">نام درون‌بازی (In-Game Name)</label>
              <input
                type="text"
                dir="ltr"
                value={inGameName}
                onChange={(e) => setInGameName(e.target.value)}
                placeholder="Example_Name"
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-[#9AA4B2]">نام کاربری TeamSpeak</label>
              <input
                type="text"
                dir="ltr"
                required
                value={teamspeakUsername}
                onChange={(e) => setTeamspeakUsername(e.target.value)}
                placeholder="TS Nickname"
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-[#9AA4B2]">آیدی Discord</label>
              <input
                type="text"
                dir="ltr"
                value={discordUsername}
                onChange={(e) => setDiscordUsername(e.target.value)}
                placeholder="username#0000"
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-[#9AA4B2]">
              توضیحات تکمیلی برای تیم مدیریت (سابقه، معرف یا دپارتمان مربوطه)
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="لطفاً بنویسید توسط چه کسی تایید شده‌اید و چه رنکی باید برای حساب شما در سامانه فعال شود..."
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[#F4C96B]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm hover:brightness-110 disabled:opacity-50 transition"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'در حال ثبت تیکت...' : 'ارسال تیکت درخواست ثبت رنک'}</span>
          </button>
        </form>

        {/* My Rank Tickets Status */}
        <div className="lg:col-span-2 caspian-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#287BFF]" />
              <span>وضعیت درخواست‌های رنک شما</span>
            </h2>
            <span className="text-xs text-[#9AA4B2] tabular-nums">{myRankTickets.length} مورد</span>
          </div>

          {myRankTickets.length === 0 ? (
            <EmptyState
              title="هنوز تیکت درخواست رنک ثبت نکرده‌اید"
              description="لطفاً همین حالا فرم مقابل را تکمیل کنید تا های‌رنک‌ها رنک شما را ثبت کنند."
            />
          ) : (
            <div className="space-y-3">
              {myRankTickets.map((t) => {
                const dt = formatTehranDateTime(t.createdAt);
                return (
                  <div
                    key={t.id}
                    className="p-4 rounded-xl bg-[#070B12]/70 border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[#F4C96B]">
                        {t.ticketCode}
                      </span>
                      <TicketStatusBadge status={t.status} />
                    </div>
                    <div className="text-xs font-semibold text-white">{t.title}</div>
                    <p className="text-[11px] text-[#9AA4B2] line-clamp-2">{t.description}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#9AA4B2] pt-2 border-t border-white/10">
                      <span className="font-mono-tabular">
                        {dt.jalali} {dt.time}
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('tickets')}
                        className="text-[#287BFF] hover:text-[#F4C96B] font-semibold"
                      >
                        باز کردن گفتگو
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const MyTicketsView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, currentRole } = useAuth();
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const [form, setForm] = useState({
    type: (staffProfile?.rankId === 'member' ? 'RANK_REQUEST' : 'SUPPORT') as TicketType,
    title: '',
    requestedRankId: 'helper',
    teamspeakUsername: staffProfile?.teamspeakUsername || '',
    discordUsername: staffProfile?.discordUsername || '',
    inGameName: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const myTickets = useMemo(
    () => data.tickets.filter((t) => t.userId === staffProfile?.uid),
    [data.tickets, staffProfile?.uid],
  );

  const assignableRanks = useMemo(
    () => data.roles.filter((r) => r.id !== 'member' && r.id !== 'founder'),
    [data.roles],
  );

  const openTicketModal = async (ticket: Ticket) => {
    setActiveTicket(ticket);
    setReplyText('');
    setLoadingMsgs(true);
    try {
      const msgs = await fetchTicketMessages(ticket.id);
      setMessages(msgs);
    } finally {
      setLoadingMsgs(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await createTicket({
        user: staffProfile,
        type: form.type,
        title: form.title,
        requestedRankId: form.type === 'RANK_REQUEST' ? form.requestedRankId : undefined,
        teamspeakUsername: form.teamspeakUsername,
        discordUsername: form.discordUsername,
        inGameName: form.inGameName,
        description: form.description,
        allUsers: data.users,
      });
      setNewModalOpen(false);
      setForm((p) => ({ ...p, title: '', description: '' }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ایجاد تیکت.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile || !activeTicket || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await replyToTicket({
        ticket: activeTicket,
        sender: staffProfile,
        senderRankName: currentRole?.nameFa || staffProfile.rankId,
        isStaffReply: false,
        content: replyText,
      });
      setReplyText('');
      const msgs = await fetchTicketMessages(activeTicket.id);
      setMessages(msgs);
    } finally {
      setSendingReply(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">تیکت‌ها و پشتیبانی کادر</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            ارسال تیکت جدید به Owner، Manager و Supervisor و پیگیری پاسخ‌ها
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setNewModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت تیکت جدید</span>
        </button>
      </div>

      {myTickets.length === 0 ? (
        <EmptyState
          title="تیکتی ثبت نکرده‌اید"
          description="برای ثبت درخواست رنک، پیگیری فعالیت یا پشتیبانی، یک تیکت جدید باز کنید."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {myTickets.map((t) => {
            const dt = formatTehranDateTime(t.updatedAt || t.createdAt);
            return (
              <div key={t.id} className="caspian-surface rounded-2xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono-tabular font-bold text-[#F4C96B]">
                        {t.ticketCode}
                      </span>
                      <span className="text-[#9AA4B2]">·</span>
                      <span className="text-blue-300">{TICKET_TYPE_LABELS[t.type]}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">{t.title}</h3>
                  </div>
                  <TicketStatusBadge status={t.status} />
                </div>

                <p className="text-xs text-[#9AA4B2] line-clamp-2">{t.description}</p>

                {t.resolutionNote && (
                  <div className="text-[11px] text-emerald-200 bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-2.5">
                    نتیجه: {t.resolutionNote}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px] text-[#9AA4B2]">
                  <span className="font-mono-tabular">
                    بروزرسانی: {dt.jalali} {dt.time}
                  </span>
                  <button
                    type="button"
                    onClick={() => openTicketModal(t)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#287BFF]/20 hover:bg-[#287BFF]/30 text-blue-200 font-semibold transition"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>مشاهده و گفتگو</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Ticket Modal */}
      <CaspianModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        title="ثبت تیکت جدید"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">موضوع تیکت</label>
              <select
                value={form.type}
                onChange={(e) => setForm((p) => ({ ...p, type: e.target.value as TicketType }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              >
                <option value="RANK_REQUEST">درخواست ثبت رنک</option>
                <option value="SUPPORT">پشتیبانی و راهنمایی</option>
                <option value="ACTIVITY_ISSUE">پیگیری گزارش فعالیت</option>
                <option value="OTHER">سایر موارد</option>
              </select>
            </div>
            {form.type === 'RANK_REQUEST' && (
              <div className="space-y-1">
                <label className="text-xs text-[#9AA4B2]">رنک درخواستی</label>
                <select
                  value={form.requestedRankId}
                  onChange={(e) => setForm((p) => ({ ...p, requestedRankId: e.target.value }))}
                  className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
                >
                  {assignableRanks.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nameFa}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">عنوان</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="مثال: درخواست ثبت رنک Admin در سامانه"
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              dir="ltr"
              value={form.teamspeakUsername}
              onChange={(e) => setForm((p) => ({ ...p, teamspeakUsername: e.target.value }))}
              placeholder="TeamSpeak"
              className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              dir="ltr"
              value={form.discordUsername}
              onChange={(e) => setForm((p) => ({ ...p, discordUsername: e.target.value }))}
              placeholder="Discord"
              className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              dir="ltr"
              value={form.inGameName}
              onChange={(e) => setForm((p) => ({ ...p, inGameName: e.target.value }))}
              placeholder="In-Game Name"
              className="rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">شرح کامل</label>
            <textarea
              required
              rows={4}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="جزئیات درخواست خود را دقیق بنویسید..."
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm"
          >
            {submitting ? 'در حال ارسال...' : 'ارسال تیکت'}
          </button>
        </form>
      </CaspianModal>

      {/* Ticket Thread Modal */}
      <CaspianModal
        open={Boolean(activeTicket)}
        onClose={() => setActiveTicket(null)}
        title={`تیکت ${activeTicket?.ticketCode || ''} · ${activeTicket?.title || ''}`}
        subtitle={activeTicket ? TICKET_TYPE_LABELS[activeTicket.type] : ''}
      >
        {activeTicket && (
          <div className="space-y-4">
            <div className="max-h-72 overflow-y-auto space-y-2.5 p-3 rounded-xl bg-[#070B12] border border-white/10">
              {loadingMsgs ? (
                <div className="py-6 text-center text-xs text-[#9AA4B2]">در حال بارگذاری پیام‌ها...</div>
              ) : messages.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#9AA4B2]">پیامی یافت نشد.</div>
              ) : (
                messages.map((m) => {
                  const dt = formatTehranDateTime(m.createdAt);
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border space-y-1 ${
                        m.isStaffReply
                          ? 'bg-[#287BFF]/15 border-[#287BFF]/35'
                          : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#F4C96B]">
                          {m.senderName}{' '}
                          {m.isStaffReply ? '(پاسخ مدیریت)' : ''}
                        </span>
                        <span className="font-mono-tabular text-[#9AA4B2]">
                          {dt.jalali} {dt.time}
                        </span>
                      </div>
                      <p className="text-xs text-white whitespace-pre-wrap">{m.content}</p>
                    </div>
                  );
                })
              )}
            </div>

            {activeTicket.status !== 'CLOSED' ? (
              <form onSubmit={handleSendReply} className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="پاسخ یا توضیح تکمیلی خود را بنویسید..."
                  className="flex-1 rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={sendingReply || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>ارسال</span>
                </button>
              </form>
            ) : (
              <div className="p-3 rounded-xl bg-white/5 text-center text-xs text-[#9AA4B2]">
                این تیکت بسته شده است.
              </div>
            )}
          </div>
        )}
      </CaspianModal>
    </div>
  );
};

export const TicketManagementView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, currentRole, isFounder } = useAuth();
  const [statusFilter, setStatusFilter] = useState<'ALL' | TicketStatus>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TicketType>('ALL');
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [assignRankId, setAssignRankId] = useState('helper');
  const [assignDeptId, setAssignDeptId] = useState('support');
  const [assignNote, setAssignNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const filteredTickets = useMemo(() => {
    return data.tickets.filter((t) => {
      if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && t.type !== typeFilter) return false;
      return true;
    });
  }, [data.tickets, statusFilter, typeFilter]);

  const assignableRanks = useMemo(
    () =>
      data.roles.filter((r) => {
        if (r.id === 'member') return false;
        if (!isFounder && r.id === 'founder') return false;
        return true;
      }),
    [data.roles, isFounder],
  );

  const openManageModal = async (t: Ticket) => {
    setSelectedTicket(t);
    setErrorMsg(null);
    setSuccessMsg(null);
    setReplyText('');
    setAssignNote('');
    const targetUser = data.users.find((u) => u.uid === t.userId);
    setAssignRankId(
      t.requestedRankId && t.requestedRankId !== 'founder' && t.requestedRankId !== 'member'
        ? t.requestedRankId
        : targetUser?.rankId && targetUser.rankId !== 'member'
          ? targetUser.rankId
          : 'helper',
    );
    setAssignDeptId(targetUser?.departmentId || 'support');
    setLoadingMsgs(true);
    try {
      const msgs = await fetchTicketMessages(t.id);
      setMessages(msgs);
    } finally {
      setLoadingMsgs(false);
    }
  };

  const handleStaffReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile || !selectedTicket || !replyText.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await replyToTicket({
        ticket: selectedTicket,
        sender: staffProfile,
        senderRankName: currentRole?.nameFa || staffProfile.rankId,
        isStaffReply: true,
        content: replyText,
      });
      setReplyText('');
      const msgs = await fetchTicketMessages(selectedTicket.id);
      setMessages(msgs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در ارسال پاسخ.');
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (newStatus: TicketStatus) => {
    if (!staffProfile || !selectedTicket) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await updateTicketStatus({
        ticket: selectedTicket,
        actor: staffProfile,
        status: newStatus,
      });
      setSelectedTicket((prev) => (prev ? { ...prev, status: newStatus } : null));
      setSuccessMsg(`وضعیت تیکت به ${TICKET_STATUS_META[newStatus].label} تغییر یافت.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در تغییر وضعیت تیکت.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssignRank = async () => {
    if (!staffProfile || !selectedTicket) return;
    const targetUser = data.users.find((u) => u.uid === selectedTicket.userId);
    if (!targetUser) {
      setErrorMsg('پروفایل کاربر درخواست‌کننده یافت نشد.');
      return;
    }
    const roleObj = data.roles.find((r) => r.id === assignRankId);
    setBusy(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await assignRankFromTicket({
        ticket: selectedTicket,
        targetUser,
        actor: staffProfile,
        newRankId: assignRankId,
        newRankNameFa: roleObj?.nameFa || assignRankId,
        newDepartmentId: assignDeptId,
        note: assignNote,
      });
      setSuccessMsg(
        `رنک «${roleObj?.nameFa || assignRankId}» با موفقیت به ${targetUser.firstName} ${targetUser.lastName} اعطا و تیکت تکمیل شد.`,
      );
      setSelectedTicket((prev) => (prev ? { ...prev, status: 'RESOLVED' } : null));
      const msgs = await fetchTicketMessages(selectedTicket.id);
      setMessages(msgs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطا در اعطای رنک.');
    } finally {
      setBusy(false);
    }
  };

  const selectedTicketOwner = selectedTicket
    ? data.users.find((u) => u.uid === selectedTicket.userId) || null
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">مدیریت تیکت‌ها و اعطای رنک</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            پاسخگویی به تیکت‌های کادر و ثبت رنک اعضای جدید (دسترسی Caspian Founder، Owner، Manager و Supervisor)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | TicketType)}
            className="rounded-xl bg-[#0B1220] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="ALL">همه موضوعات</option>
            <option value="RANK_REQUEST">درخواست ثبت رنک</option>
            <option value="SUPPORT">پشتیبانی</option>
            <option value="ACTIVITY_ISSUE">پیگیری فعالیت</option>
            <option value="OTHER">سایر</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | TicketStatus)}
            className="rounded-xl bg-[#0B1220] border border-white/10 px-3 py-2 text-xs text-white"
          >
            <option value="ALL">همه وضعیت‌ها</option>
            <option value="OPEN">باز</option>
            <option value="IN_PROGRESS">در حال بررسی</option>
            <option value="RESOLVED">حل‌شده</option>
            <option value="CLOSED">بسته‌شده</option>
          </select>
        </div>
      </div>

      {filteredTickets.length === 0 ? (
        <EmptyState
          title="تیکتی در این فیلتر وجود ندارد"
          description="با ثبت درخواست رنک یا تیکت پشتیبانی توسط اعضا، موارد در این پنل نمایش داده می‌شوند."
        />
      ) : (
        <div className="caspian-surface rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-white/[0.03] border-b border-white/10 text-[#9AA4B2]">
                <tr>
                  <th className="px-4 py-3 font-medium">شناسه</th>
                  <th className="px-4 py-3 font-medium">ارسال‌کننده</th>
                  <th className="px-4 py-3 font-medium">نوع و عنوان</th>
                  <th className="px-4 py-3 font-medium">رنک درخواستی</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">مدیریت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filteredTickets.map((t) => {
                  const reqRole = data.roles.find((r) => r.id === t.requestedRankId);
                  return (
                    <tr key={t.id} className="hover:bg-white/[0.03] transition">
                      <td className="px-4 py-3 font-mono-tabular text-[#F4C96B]">{t.ticketCode}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{t.userName}</div>
                        <div className="text-[11px] text-[#9AA4B2]">{t.userRankId}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">{t.title}</div>
                        <div className="text-[11px] text-blue-300">{TICKET_TYPE_LABELS[t.type]}</div>
                      </td>
                      <td className="px-4 py-3 text-[#F4C96B]">
                        {reqRole?.nameFa || t.requestedRankId || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <TicketStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openManageModal(t)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#287BFF]/20 hover:bg-[#287BFF]/30 text-blue-200 font-semibold transition"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>پاسخ و مدیریت</span>
                        </button>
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
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
        title={`مدیریت تیکت ${selectedTicket?.ticketCode || ''}`}
        subtitle={selectedTicket?.title}
        maxWidthClass="max-w-3xl"
      >
        {selectedTicket && (
          <div className="space-y-5">
            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                {successMsg}
              </div>
            )}

            {/* User & Ticket Info */}
            <div className="p-4 rounded-xl bg-[#070B12] border border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="flex items-center gap-3">
                <StaffAvatar
                  photoURL={selectedTicketOwner?.photoURL}
                  name={selectedTicket.userName}
                  size="sm"
                />
                <div>
                  <div className="font-bold text-white">{selectedTicket.userName}</div>
                  <div className="text-[11px] text-[#9AA4B2]">
                    رنک فعلی: <strong className="text-[#F4C96B]">{selectedTicketOwner?.rankId || selectedTicket.userRankId}</strong>
                    {selectedTicket.teamspeakUsername ? ` · TS: ${selectedTicket.teamspeakUsername}` : ''}
                    {selectedTicket.discordUsername ? ` · DC: ${selectedTicket.discordUsername}` : ''}
                    {selectedTicket.inGameName ? ` · IG: ${selectedTicket.inGameName}` : ''}
                  </div>
                </div>
              </div>
              <TicketStatusBadge status={selectedTicket.status} />
            </div>

            {/* Assign Rank Card */}
            {(selectedTicket.type === 'RANK_REQUEST' ||
              selectedTicketOwner?.rankId === 'member') && (
              <div className="p-4 rounded-xl bg-[#F4C96B]/10 border border-[#F4C96B]/35 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-[#F4C96B]">
                  <UserCheck className="w-4 h-4" />
                  <span>ثبت و اعطای رنک سازمانی به کاربر</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={assignRankId}
                    onChange={(e) => setAssignRankId(e.target.value)}
                    className="rounded-xl bg-[#070B12] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    {assignableRanks.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.nameFa}
                      </option>
                    ))}
                  </select>
                  <select
                    value={assignDeptId}
                    onChange={(e) => setAssignDeptId(e.target.value)}
                    className="rounded-xl bg-[#070B12] border border-white/15 px-3 py-2 text-xs text-white"
                  >
                    {data.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameFa}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  placeholder="یادداشت ثبت رنک (اختیاری)..."
                  className="w-full rounded-xl bg-[#070B12] border border-white/15 px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleAssignRank}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 disabled:opacity-50"
                >
                  <Award className="w-4 h-4" />
                  <span>اعطای رنک و حل تیکت</span>
                </button>
              </div>
            )}

            {/* Thread */}
            <div className="max-h-64 overflow-y-auto space-y-2.5 p-3 rounded-xl bg-[#070B12] border border-white/10">
              {loadingMsgs ? (
                <div className="py-6 text-center text-xs text-[#9AA4B2]">در حال بارگذاری پیام‌ها...</div>
              ) : (
                messages.map((m) => {
                  const dt = formatTehranDateTime(m.createdAt);
                  return (
                    <div
                      key={m.id}
                      className={`p-3 rounded-xl border space-y-1 ${
                        m.isStaffReply
                          ? 'bg-[#287BFF]/15 border-[#287BFF]/35'
                          : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#F4C96B]">
                          {m.senderName} {m.senderRankName ? `(${m.senderRankName})` : ''}
                        </span>
                        <span className="font-mono-tabular text-[#9AA4B2]">
                          {dt.jalali} {dt.time}
                        </span>
                      </div>
                      <p className="text-xs text-white whitespace-pre-wrap">{m.content}</p>
                    </div>
                  );
                })
              )}
            </div>

            {/* Reply Form */}
            <form onSubmit={handleStaffReply} className="flex items-center gap-2">
              <input
                type="text"
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="پاسخ مدیریت را بنویسید..."
                className="flex-1 rounded-xl bg-[#070B12] border border-white/10 px-3.5 py-2.5 text-xs text-white"
              />
              <button
                type="submit"
                disabled={busy || !replyText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#287BFF] text-white font-bold text-xs disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>ارسال پاسخ</span>
              </button>
            </form>

            {/* Quick Status Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
              <span className="text-[11px] text-[#9AA4B2]">تغییر وضعیت تیکت:</span>
              {(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'] as TicketStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={busy || selectedTicket.status === st}
                  onClick={() => handleStatusChange(st)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-white disabled:opacity-40"
                >
                  {TICKET_STATUS_META[st].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </CaspianModal>
    </div>
  );
};
