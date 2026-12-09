import React, { useMemo, useState } from 'react';
import { CalendarDays, Check, Clock, ExternalLink, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { fetchMeetingParticipants, respondToMeetingRsvp } from '../../services/caspianService';
import type { Meeting, MeetingParticipant, RsvpStatus } from '../../types/caspian';
import { getTehranTodayGregorian, toJalaliDate } from '../../utils/tehranDate';
import { CaspianModal, EmptyState } from '../../components/CaspianUI';

export const MeetingsView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile } = useAuth();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [participants, setParticipants] = useState<MeetingParticipant[]>([]);
  const [loadingRsvp, setLoadingRsvp] = useState(false);

  const today = getTehranTodayGregorian();

  const filteredMeetings = useMemo(() => {
    return data.meetings.filter((m) => {
      if (tab === 'upcoming') {
        return m.status === 'SCHEDULED' || m.status === 'IN_PROGRESS' || m.dateGregorian >= today;
      }
      return m.status === 'COMPLETED' || m.status === 'CANCELLED' || m.dateGregorian < today;
    });
  }, [data.meetings, tab, today]);

  const openParticipants = async (m: Meeting) => {
    setSelectedMeeting(m);
    const list = await fetchMeetingParticipants(m.id);
    setParticipants(list);
  };

  const handleRsvp = async (meetingId: string, status: RsvpStatus) => {
    if (!staffProfile) return;
    setLoadingRsvp(true);
    try {
      await respondToMeetingRsvp({ meetingId, user: staffProfile, rsvpStatus: status });
      if (selectedMeeting?.id === meetingId) {
        const updated = await fetchMeetingParticipants(meetingId);
        setParticipants(updated);
      }
    } finally {
      setLoadingRsvp(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">جلسات رسمی کاسپین</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            مشاهده جلسات برنامه‌ریزی‌شده، تایید حضور و بررسی شرکت‌کنندگان به وقت تهران
          </p>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-[#0B1220] border border-white/10">
          <button
            type="button"
            onClick={() => setTab('upcoming')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              tab === 'upcoming' ? 'bg-[#F4C96B] text-[#070B12]' : 'text-[#9AA4B2] hover:text-white'
            }`}
          >
            جلسات پیش‌رو
          </button>
          <button
            type="button"
            onClick={() => setTab('past')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
              tab === 'past' ? 'bg-[#F4C96B] text-[#070B12]' : 'text-[#9AA4B2] hover:text-white'
            }`}
          >
            جلسات گذشته
          </button>
        </div>
      </div>

      {filteredMeetings.length === 0 ? (
        <EmptyState
          title="جلسه‌ای در این بخش وجود ندارد"
          description="در صورت برنامه‌ریزی جلسه جدید توسط مدیریت، اعلان فوری برای شما ارسال خواهد شد."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMeetings.map((m) => (
            <div key={m.id} className="caspian-surface rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-white">{m.title}</h3>
                  <div className="text-xs text-[#9AA4B2] mt-1 flex flex-wrap items-center gap-2 font-mono-tabular">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="w-3.5 h-3.5 text-[#F4C96B]" />
                      {m.dateJalali || toJalaliDate(m.dateGregorian)} ({m.dateGregorian})
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#287BFF]" />
                      {m.timeTehran} IRST ({m.durationMinutes} دقیقه)
                    </span>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-bold ${
                    m.status === 'CANCELLED'
                      ? 'text-red-400'
                      : m.status === 'COMPLETED'
                        ? 'text-emerald-400'
                        : 'text-[#F4C96B]'
                  }`}
                >
                  {m.status}
                </span>
              </div>

              {m.description && (
                <p className="text-xs text-[#9AA4B2] leading-relaxed">{m.description}</p>
              )}

              <div className="text-xs text-[#9AA4B2] flex items-center justify-between pt-2 border-t border-white/10">
                <span>بستر برگزاری: {m.platform}</span>
                {m.meetingLink && (
                  <a
                    href={m.meetingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#287BFF] hover:text-[#F4C96B]"
                  >
                    <span>ورود به جلسه</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={loadingRsvp || m.status === 'CANCELLED'}
                    onClick={() => handleRsvp(m.id, 'CONFIRMED')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs text-emerald-300 font-semibold transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>تأیید حضور</span>
                  </button>
                  <button
                    type="button"
                    disabled={loadingRsvp || m.status === 'CANCELLED'}
                    onClick={() => handleRsvp(m.id, 'DECLINED')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs text-red-300 font-semibold transition"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>عدم حضور</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openParticipants(m)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white transition"
                >
                  <Users className="w-3.5 h-3.5 text-[#287BFF]" />
                  <span>فهرست مدعوین ({m.participantIds.length})</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <CaspianModal
        open={Boolean(selectedMeeting)}
        onClose={() => setSelectedMeeting(null)}
        title={`حاضرین جلسه: ${selectedMeeting?.title || ''}`}
      >
        <div className="space-y-2.5 max-h-80 overflow-y-auto">
          {participants.length === 0 ? (
            <p className="text-xs text-[#9AA4B2]">هنوز وضعیت حضوری ثبت نشده است.</p>
          ) : (
            participants.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl bg-[#070B12] border border-white/10 flex items-center justify-between text-xs"
              >
                <span className="text-white font-medium">{p.userName}</span>
                <span
                  className={
                    p.rsvpStatus === 'CONFIRMED'
                      ? 'text-emerald-400 font-bold'
                      : p.rsvpStatus === 'DECLINED'
                        ? 'text-red-400 font-bold'
                        : 'text-[#F4C96B]'
                  }
                >
                  {p.rsvpStatus === 'CONFIRMED'
                    ? 'تأییدشده'
                    : p.rsvpStatus === 'DECLINED'
                      ? 'عدم حضور'
                      : 'در انتظار پاسخ'}
                </span>
              </div>
            ))
          )}
        </div>
      </CaspianModal>
    </div>
  );
};
