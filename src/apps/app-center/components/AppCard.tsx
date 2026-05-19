import * as Icons from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { AppManifest } from '../registry';

interface AppCardProps {
  app: AppManifest;
  onLaunch: (app: AppManifest) => void;
}

function getIcon(name: string): LucideIcon {
  const icon = (Icons as Record<string, LucideIcon>)[name];
  return icon || Icons.AppWindow;
}

export default function AppCard({ app, onLaunch }: AppCardProps) {
  const Icon = getIcon(app.icon);
  return (
    <button
      onClick={() => onLaunch(app)}
      className="flex flex-col items-start gap-3 p-4 rounded-xl border border-[var(--abu-border)] bg-[var(--abu-bg-secondary)] hover:bg-[var(--abu-bg-hover)] transition-all duration-150 text-left hover:shadow-sm hover:-translate-y-0.5"
    >
      <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-[var(--abu-bg-active)]">
        <Icon className="h-5 w-5 text-[var(--abu-clay)]" strokeWidth={1.75} />
      </div>
      <div>
        <div className="text-[14px] font-medium text-[var(--abu-text-primary)]">{app.name}</div>
        <div className="text-[12px] text-[var(--abu-text-muted)] mt-0.5">{app.description}</div>
      </div>
    </button>
  );
}
