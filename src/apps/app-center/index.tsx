import { useState } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';
import AppGrid from './components/AppGrid';
import { SuspendedApp } from './registry';
import type { AppManifest } from './registry';

export default function AppCenterView() {
  const [activeApp, setActiveApp] = useState<AppManifest | null>(null);
  const setViewMode = useSettingsStore((s) => s.setViewMode);

  const handleLaunch = (app: AppManifest) => setActiveApp(app);

  const handleBack = () => {
    if (activeApp) setActiveApp(null);
    else setViewMode('chat');
  };

  if (activeApp) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-2 px-4 py-2 border-b border-[var(--abu-border)] shrink-0 bg-[var(--abu-bg-subtle)]">
          <button onClick={() => setActiveApp(null)} className="btn-ghost p-1.5 rounded-md text-[var(--abu-text-tertiary)] hover:text-[var(--abu-text-primary)] hover:bg-[var(--abu-bg-hover)]">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <span className="text-[13px] text-[var(--abu-text-secondary)]">返回应用中心</span>
        </div>
        <div className="flex-1 min-h-0"><SuspendedApp app={activeApp} /></div>
      </div>
    );
  }

  return <AppGrid onLaunch={handleLaunch} onBack={handleBack} />;
}
