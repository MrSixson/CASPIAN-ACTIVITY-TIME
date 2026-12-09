import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthExperience } from './components/AuthExperience';
import { PendingApprovalView } from './components/PendingApprovalView';
import { WorkspaceShell } from './components/WorkspaceShell';
import { CaspianLogo } from './components/CaspianLogo';

const RootRouter: React.FC = () => {
  const { authReady, firebaseUser, staffProfile, profileError, retryProfileProvision, isApproved } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070B12] text-white flex flex-col items-center justify-center gap-4">
        <CaspianLogo size="lg" />
        <div dir="ltr" className="font-mono-tabular text-xs text-[#F4C96B]">
          INITIALIZING CASPIAN SECURITY SYSTEM...
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthExperience />;
  }

  if (!staffProfile) {
    return (
      <div className="min-h-screen bg-[#070B12] text-white flex flex-col items-center justify-center gap-4 px-6">
        <CaspianLogo size="lg" />
        {profileError ? (
          <div className="w-full max-w-md rounded-xl border border-[#8B5A35] bg-[#15120F] p-5 text-center">
            <div className="text-sm font-semibold text-[#F4C96B]">پروفایل سازمانی آماده نیست</div>
            <p dir="rtl" className="mt-3 break-words text-xs leading-7 text-[#C7CDD6]">{profileError}</p>
            <button
              type="button"
              onClick={() => void retryProfileProvision()}
              className="mt-4 rounded-lg bg-[#F4C96B] px-5 py-2 text-sm font-bold text-[#070B12] hover:bg-[#E8B94F]"
            >
              تلاش مجدد برای ساخت پروفایل
            </button>
          </div>
        ) : (
          <div className="text-xs text-[#9AA4B2]">در حال بارگذاری پروفایل سازمانی کاسپین...</div>
        )}
      </div>
    );
  }

  if (!isApproved) {
    return <PendingApprovalView />;
  }

  return <WorkspaceShell />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <RootRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
