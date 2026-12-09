import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, CheckCircle2, Clock, SearchX, ShieldCheck, X, XCircle } from 'lucide-react';
import type { AccountStatus, ActivityStatus } from '../types/caspian';

export const CaspianModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidthClass = 'max-w-2xl', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto perspective-1600">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.92, rotateX: 8, y: 18 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, rotateX: -6, y: 10 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 w-full ${maxWidthClass} caspian-surface caspian-gold-ring rounded-2xl p-6 md:p-7 shadow-2xl max-h-[90vh] overflow-y-auto`}
          >
            <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-white/10">
              <div>
                <h3 className="text-lg font-bold text-white">{title}</h3>
                {subtitle && <p className="text-xs text-[#9AA4B2] mt-1">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-[#9AA4B2] hover:text-white transition"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export const ActivityStatusBadge: React.FC<{ status: ActivityStatus }> = ({ status }) => {
  if (status === 'VERIFIED_BY_FOUNDER') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-l from-[#F4C96B]/25 to-[#F4C96B]/10 border border-[#F4C96B]/60 text-[#F4C96B] text-[11px] font-bold shadow-[0_0_16px_-4px_rgba(244,201,107,0.45)] whitespace-nowrap">
        <Award className="w-3.5 h-3.5" />
        <span dir="ltr" className="font-display-en tracking-wide">VERIFIED BY FOUNDER</span>
      </span>
    );
  }
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>تأیید مدیریت</span>
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5" />
        <span>رد شده</span>
      </span>
    );
  }
  if (status === 'UNDER_REVIEW') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#287BFF] whitespace-nowrap">
        <ShieldCheck className="w-3.5 h-3.5" />
        <span>در حال بررسی</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F4C96B] whitespace-nowrap">
      <Clock className="w-3.5 h-3.5" />
      <span>در انتظار بررسی</span>
    </span>
  );
};

export const AccountStatusText: React.FC<{ status: AccountStatus }> = ({ status }) => {
  const map: Record<AccountStatus, { label: string; cls: string }> = {
    APPROVED: { label: 'تأییدشده', cls: 'text-emerald-400' },
    PENDING: { label: 'در انتظار تأیید', cls: 'text-[#F4C96B]' },
    SUSPENDED: { label: 'تعلیق‌شده', cls: 'text-red-400' },
    REJECTED: { label: 'ردشده', cls: 'text-rose-400' },
  };
  const info = map[status];
  return <span className={`text-xs font-semibold ${info.cls}`}>{info.label}</span>;
};

export const StaffAvatar: React.FC<{
  photoURL?: string;
  name: string;
  isFounder?: boolean;
  size?: 'sm' | 'md' | 'lg';
}> = ({ photoURL, name, isFounder = false, size = 'md' }) => {
  const sizeCls =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-16 h-16' : 'w-10 h-10';
  const fallback = isFounder
    ? '/src/assets/images/avatar_founder_portrait_1796835085560.jpg'
    : '/src/assets/images/avatar_staff_portrait_1796835086555.jpg';

  return (
    <div
      className={`${sizeCls} rounded-xl overflow-hidden shrink-0 border ${
        isFounder ? 'border-[#F4C96B]/60' : 'border-white/15'
      } bg-[#0B1220]`}
    >
      <img
        src={photoURL || fallback}
        alt={name}
        referrerPolicy="no-referrer"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).src = fallback;
        }}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="rounded-2xl border border-white/10 bg-[#0B1220]/70 p-10 text-center space-y-3">
    <div className="w-12 h-12 mx-auto rounded-xl bg-white/5 flex items-center justify-center text-[#9AA4B2]">
      <SearchX className="w-6 h-6" />
    </div>
    <h4 className="text-base font-semibold text-white">{title}</h4>
    <p className="text-xs text-[#9AA4B2] max-w-md mx-auto leading-relaxed">{description}</p>
    {actionLabel && onAction && (
      <div className="pt-2">
        <button
          type="button"
          onClick={onAction}
          className="px-4 py-2 rounded-xl bg-[#F4C96B] text-[#070B12] text-xs font-bold hover:brightness-110 transition"
        >
          {actionLabel}
        </button>
      </div>
    )}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div className="space-y-3">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="h-12 rounded-xl bg-white/[0.04] border border-white/[0.05] animate-pulse"
      />
    ))}
  </div>
);
