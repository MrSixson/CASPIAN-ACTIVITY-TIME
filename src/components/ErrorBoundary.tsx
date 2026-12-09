import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  render() {
    if (this.state.hasError) {
      let parsedMsg = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          parsedMsg = `${parsed.error} (${parsed.operationType} · ${parsed.path || ''})`;
        }
      } catch {
        // Use raw message
      }

      return (
        <div className="min-h-screen bg-[#070B12] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full caspian-surface rounded-2xl p-8 text-center space-y-5 border border-red-500/25">
            <div className="w-14 h-14 mx-auto rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold">خطای سیستمی یا عدم دسترسی</h1>
            <p className="text-sm text-[#9AA4B2] leading-relaxed font-mono-tabular break-words">
              {parsedMsg}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F4C96B] text-[#070B12] font-semibold text-sm hover:brightness-110 transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>بارگذاری مجدد سامانه</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
