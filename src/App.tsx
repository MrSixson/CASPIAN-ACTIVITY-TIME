import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthExperience } from './components/AuthExperience';
import { PendingApprovalView } from './components/PendingApprovalView';
import { WorkspaceShell } from './components/WorkspaceShell';
import { CaspianLogo } from './components/CaspianLogo';

const RootRouter: React.FC = () => {
  const { authReady, firebaseUser, staffProfile, isApproved } = useAuth();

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
      <div className="min-h-screen bg-[#070B12] text-white flex flex-col items-center justify-center gap-4">
        <CaspianLogo size="lg" />
        <div className="text-xs text-[#9AA4B2]">در حال بارگذاری پروفایل سازمانی کاسپین...</div>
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
