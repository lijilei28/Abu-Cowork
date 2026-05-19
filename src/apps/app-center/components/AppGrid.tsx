import { apps } from '../registry';
import AppCard from './AppCard';
import type { AppManifest } from '../registry';

interface AppGridProps {
  onLaunch: (app: AppManifest) => void;
  onBack: () => void;
}

export default function AppGrid({ onLaunch, onBack }: AppGridProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-6 py-4 border-b border-[var(--abu-border)] shrink-0">
        <button onClick={onBack} className="btn-ghost p-1.5 rounded-md text-[var(--abu-text-tertiary)] hover:text-[var(--abu-text-primary)] hover:bg-[var(--abu-bg-hover)]">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <div>
          <h1 className="text-[16px] font-semibold text-[var(--abu-text-primary)]">应用中心</h1>
          <p className="text-[12px] text-[var(--abu-text-muted)] mt-0.5">选择一个应用开始使用</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-6 py-5">
        <div className="grid grid-cols-2 gap-4">
          {apps.map((app) => <AppCard key={app.id} app={app} onLaunch={onLaunch} />)}
        </div>
        {apps.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <p className="text-[14px] text-[var(--abu-text-muted)]">暂无应用</p>
            <p className="text-[12px] text-[var(--abu-text-muted)] mt-1">后续会在这里添加更多应用</p>
          </div>
        )}
      </div>
    </div>
  );
}
