import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { getAppError, type AppErrorDetails } from '../utils/appErrors';

interface State {
  hasError: boolean;
  error: AppErrorDetails | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error: getAppError(error) };
  }

  render() {
    if (this.state.hasError) {
      const safeError = this.state.error ?? getAppError(null);

      return (
        <div className="min-h-screen bg-[#070B12] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full caspian-surface rounded-2xl p-8 text-center space-y-5 border border-red-500/25">
            <div className="w-14 h-14 mx-auto rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold">{safeError.title}</h1>
            <p className="text-sm text-[#9AA4B2] leading-relaxed break-words">
              {safeError.message}
            </p>
            <div dir="ltr" className="text-[10px] tracking-wider text-[#667085] font-mono-tabular">
              CASPIAN ERROR · {safeError.code}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-semibold text-sm hover:brightness-110 transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{safeError.retryable ? 'تلاش مجدد' : 'بارگذاری مجدد سامانه'}</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
