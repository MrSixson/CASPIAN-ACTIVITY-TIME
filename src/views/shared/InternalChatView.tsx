import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { Hash, Lock, MessageSquarePlus, Plus, Send, Settings, Trash2, Users } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { CaspianDataState } from '../../hooks/useCaspianData';
import { db } from '../../lib/firebase';
import {
  deleteChatChannel,
  makeId,
  saveChatChannel,
  sendChatMessage,
} from '../../services/caspianService';
import type { ChannelType, ChatChannel, ChatMessage, StaffUser } from '../../types/caspian';
import { formatTehranDateTime } from '../../utils/tehranDate';
import { CaspianModal, EmptyState, StaffAvatar } from '../../components/CaspianUI';

export const InternalChatView: React.FC<{ data: CaspianDataState }> = ({ data }) => {
  const { staffProfile, currentRole, isFounder, hasPermission } = useAuth();
  const [activeChannelId, setActiveChannelId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [dmModalOpen, setDmModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<ChatChannel | null>(null);
  const [unreadMap, setUnreadMap] = useState<Record<string, number>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [channelForm, setChannelForm] = useState({
    id: '',
    name: '',
    nameFa: '',
    description: '',
    channelType: 'PUBLIC_STAFF' as ChannelType,
    allowedRankIds: [] as string[],
    allowedDepartmentId: '',
  });

  const canManageChannels = isFounder || hasPermission('system_configuration');
  const canSendChat = isFounder || hasPermission('internal_chat');

  const channels = useMemo(() => {
    const list = [...data.channels];
    list.sort((a, b) => a.nameFa.localeCompare(b.nameFa));
    return list;
  }, [data.channels]);

  useEffect(() => {
    if (!activeChannelId && channels.length > 0) {
      setActiveChannelId(channels[0].id);
    }
  }, [channels, activeChannelId]);

  const activeChannel = channels.find((c) => c.id === activeChannelId) || null;

  useEffect(() => {
    if (!activeChannelId) {
      setMessages([]);
      return;
    }
    setUnreadMap((prev) => ({ ...prev, [activeChannelId]: 0 }));
    const q = query(
      collection(db, 'chat_messages'),
      where('channelId', '==', activeChannelId),
      orderBy('createdAt', 'asc'),
      limit(120),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(snap.docs.map((d) => d.data() as ChatMessage));
        setTimeout(() => {
          scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
        }, 60);
      },
      () => {
        setMessages([]);
      },
    );
    return unsub;
  }, [activeChannelId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile || !activeChannel || !inputText.trim() || !canSendChat) return;
    setSending(true);
    try {
      await sendChatMessage({
        channel: activeChannel,
        sender: staffProfile,
        senderRankName: currentRole?.nameFa || staffProfile.rankId,
        content: inputText,
      });
      setInputText('');
    } finally {
      setSending(false);
    }
  };

  const openNewChannel = () => {
    setEditingChannel(null);
    setChannelForm({
      id: makeId('ch'),
      name: '',
      nameFa: '',
      description: '',
      channelType: 'MANAGEMENT',
      allowedRankIds: ['founder', 'owner', 'manager', 'supervisor'],
      allowedDepartmentId: '',
    });
    setChannelModalOpen(true);
  };

  const openEditChannel = (ch: ChatChannel) => {
    setEditingChannel(ch);
    setChannelForm({
      id: ch.id,
      name: ch.name,
      nameFa: ch.nameFa,
      description: ch.description || '',
      channelType: ch.channelType,
      allowedRankIds: ch.allowedRankIds,
      allowedDepartmentId: ch.allowedDepartmentId || '',
    });
    setChannelModalOpen(true);
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffProfile) return;
    await saveChatChannel({
      actor: staffProfile,
      channel: channelForm,
      isNew: !editingChannel,
    });
    setChannelModalOpen(false);
    setActiveChannelId(channelForm.id);
  };

  const startDirectMessage = async (peer: StaffUser) => {
    if (!staffProfile) return;
    const ids = [staffProfile.uid, peer.uid].sort();
    const dmId = `dm_${ids[0].slice(0, 10)}_${ids[1].slice(0, 10)}`;
    await saveChatChannel({
      actor: staffProfile,
      channel: {
        id: dmId,
        name: `DM ${peer.username}`,
        nameFa: `گفتگوی خصوصی · ${peer.firstName} ${peer.lastName}`,
        description: `گفتگوی مستقیم با ${peer.firstName} ${peer.lastName}`,
        channelType: 'DIRECT',
        allowedRankIds: [],
        participantIds: ids,
      },
      isNew: !channels.some((c) => c.id === dmId),
    });
    setDmModalOpen(false);
    setActiveChannelId(dmId);
  };

  const approvedPeers = useMemo(
    () => data.users.filter((u) => u.status === 'APPROVED' && u.uid !== staffProfile?.uid),
    [data.users, staffProfile?.uid],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">ارتباطات داخلی و کانال‌های کادر</h1>
          <p className="text-xs text-[#9AA4B2] mt-1">
            پیام‌رسان ایمن سازمانی با کنترل دسترسی بر اساس رنک و دپارتمان
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canManageChannels && (
            <>
              <button
                type="button"
                onClick={openNewChannel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 transition"
              >
                <Plus className="w-4 h-4" />
                <span>کانال جدید</span>
              </button>
              <button
                type="button"
                onClick={() => setDmModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white transition"
              >
                <MessageSquarePlus className="w-4 h-4 text-[#287BFF]" />
                <span>پیام خصوصی</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 min-h-[560px]">
        {/* Channels Sidebar */}
        <aside className="caspian-surface rounded-2xl p-4 space-y-4">
          <div className="text-xs font-semibold text-[#9AA4B2] flex items-center justify-between">
            <span>کانال‌های مجاز ({channels.length})</span>
            <Users className="w-3.5 h-3.5" />
          </div>
          <div className="space-y-1.5 max-h-[420px] overflow-y-auto">
            {channels.map((ch) => {
              const active = ch.id === activeChannelId;
              const unread = unreadMap[ch.id] || 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setActiveChannelId(ch.id)}
                  className={`w-full text-right px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs transition ${
                    active
                      ? 'bg-[#F4C96B]/15 border border-[#F4C96B]/45 text-white font-semibold'
                      : 'hover:bg-white/5 text-[#9AA4B2] hover:text-white border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    {ch.channelType === 'PUBLIC_STAFF' ? (
                      <Hash className="w-3.5 h-3.5 text-[#287BFF] shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#F4C96B] shrink-0" />
                    )}
                    <span className="truncate">{ch.nameFa}</span>
                  </span>
                  {unread > 0 && (
                    <span className="font-mono-tabular text-[11px] text-[#F4C96B]">{unread}</span>
                  )}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Message Viewport */}
        <section className="lg:col-span-3 caspian-surface rounded-2xl flex flex-col overflow-hidden h-[600px]">
          {!activeChannel ? (
            <div className="flex-1 flex items-center justify-center p-6">
              <EmptyState
                title="کانالی انتخاب نشده است"
                description="یکی از کانال‌های مجاز را از ستون کنار انتخاب کنید."
              />
            </div>
          ) : (
            <>
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-white">{activeChannel.nameFa}</h2>
                  <p className="text-[11px] text-[#9AA4B2]">{activeChannel.description || activeChannel.name}</p>
                </div>
                {canManageChannels && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditChannel(activeChannel)}
                      className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#9AA4B2] hover:text-white"
                      title="تنظیمات کانال"
                    >
                      <Settings className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteChatChannel(activeChannel.id);
                        setActiveChannelId('');
                      }}
                      className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400"
                      title="حذف کانال"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
                {messages.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-[#9AA4B2]">
                    هنوز پیامی در این کانال ارسال نشده است. گفتگو را آغاز کنید.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === staffProfile?.uid;
                    const dt = formatTehranDateTime(msg.createdAt);
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-start gap-3 ${isMine ? 'flex-row-reverse' : ''}`}
                      >
                        <StaffAvatar
                          photoURL={msg.senderPhotoURL}
                          name={msg.senderName}
                          size="sm"
                        />
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 space-y-1 ${
                            isMine
                              ? 'bg-[#287BFF]/20 border border-[#287BFF]/40 text-white'
                              : 'bg-[#070B12]/90 border border-white/10 text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-semibold text-[#F4C96B]">{msg.senderName}</span>
                            {msg.senderRankName && (
                              <span className="text-[#9AA4B2]">· {msg.senderRankName}</span>
                            )}
                            <span className="text-[#9AA4B2] font-mono-tabular" dir="ltr">
                              {dt.time}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                            {msg.content}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-white/10 flex items-center gap-3">
                <input
                  type="text"
                  disabled={!canSendChat || sending}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    canSendChat
                      ? `ارسال پیام در ${activeChannel.nameFa}...`
                      : 'شما مجوز ارسال پیام در چت داخلی را ندارید.'
                  }
                  className="flex-1 rounded-xl bg-[#070B12] border border-white/10 px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#F4C96B]"
                />
                <button
                  type="submit"
                  disabled={!canSendChat || sending || !inputText.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-xs hover:brightness-110 disabled:opacity-50 transition"
                >
                  <Send className="w-4 h-4" />
                  <span>ارسال</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Create/Edit Channel Modal */}
      <CaspianModal
        open={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        title={editingChannel ? 'ویرایش کانال داخلی' : 'ایجاد کانال جدید'}
      >
        <form onSubmit={handleSaveChannel} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام فارسی کانال</label>
              <input
                type="text"
                required
                value={channelForm.nameFa}
                onChange={(e) => setChannelForm((p) => ({ ...p, nameFa: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">نام لاتین</label>
              <input
                type="text"
                required
                dir="ltr"
                value={channelForm.name}
                onChange={(e) => setChannelForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">نوع کانال</label>
            <select
              value={channelForm.channelType}
              onChange={(e) =>
                setChannelForm((p) => ({ ...p, channelType: e.target.value as ChannelType }))
              }
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            >
              <option value="PUBLIC_STAFF">عمومی کادر (همه اعضای تاییدشده)</option>
              <option value="MANAGEMENT">مدیریتی (بر اساس رنک‌های مجاز)</option>
              <option value="ADMINISTRATION">ادمین‌ها و ناظران</option>
              <option value="MEDIA">تیم رسانه</option>
              <option value="DEPARTMENT">مخصوص دپارتمان</option>
            </select>
          </div>

          {channelForm.channelType === 'DEPARTMENT' && (
            <div className="space-y-1">
              <label className="text-xs text-[#9AA4B2]">دپارتمان مجاز</label>
              <select
                value={channelForm.allowedDepartmentId}
                onChange={(e) =>
                  setChannelForm((p) => ({ ...p, allowedDepartmentId: e.target.value }))
                }
                className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
              >
                <option value="">انتخاب دپارتمان...</option>
                {data.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nameFa}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs text-[#9AA4B2]">رنک‌های مجاز برای مشاهده کانال</label>
            <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto p-2 rounded-xl bg-[#070B12] border border-white/10">
              {data.roles.map((r) => {
                const checked = channelForm.allowedRankIds.includes(r.id);
                return (
                  <label key={r.id} className="flex items-center gap-2 text-xs text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        setChannelForm((p) => ({
                          ...p,
                          allowedRankIds: e.target.checked
                            ? [...p.allowedRankIds, r.id]
                            : p.allowedRankIds.filter((x) => x !== r.id),
                        }));
                      }}
                    />
                    <span>{r.nameFa}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[#9AA4B2]">توضیحات</label>
            <input
              type="text"
              value={channelForm.description}
              onChange={(e) => setChannelForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full rounded-xl bg-[#070B12] border border-white/10 px-3 py-2 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-bold text-sm"
          >
            ذخیره کانال
          </button>
        </form>
      </CaspianModal>

      {/* Start Direct Message Modal */}
      <CaspianModal
        open={dmModalOpen}
        onClose={() => setDmModalOpen(false)}
        title="شروع گفتگوی خصوصی با عضو کادر"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {approvedPeers.map((peer) => (
            <button
              key={peer.uid}
              type="button"
              onClick={() => startDirectMessage(peer)}
              className="w-full p-3 rounded-xl bg-[#070B12] hover:bg-white/10 border border-white/10 flex items-center justify-between text-right transition"
            >
              <div className="flex items-center gap-3">
                <StaffAvatar photoURL={peer.photoURL} name={peer.firstName} size="sm" />
                <div>
                  <div className="text-xs font-bold text-white">
                    {peer.firstName} {peer.lastName}
                  </div>
                  <div className="text-[11px] text-[#9AA4B2]">{peer.username}</div>
                </div>
              </div>
              <span className="text-[11px] text-[#287BFF]">شروع گفتگو</span>
            </button>
          ))}
        </div>
      </CaspianModal>
    </div>
  );
};
