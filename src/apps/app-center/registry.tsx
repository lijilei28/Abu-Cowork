import type { ComponentType, LazyExoticComponent } from 'react';
import { lazy, Suspense } from 'react';

export interface AppManifest {
  id: string;
  name: string;
  description: string;
  icon: string;
  entry: LazyExoticComponent<ComponentType<any>>;
  skill?: string;
}

export function AppFallback() {
  return (
    <div className="flex items-center justify-center h-full">
      <div className="text-sm text-[var(--abu-text-muted)]">加载中...</div>
    </div>
  );
}

export function SuspendedApp({ app }: { app: AppManifest }) {
  const AppComponent = app.entry;
  return (
    <Suspense fallback={<AppFallback />}>
      <AppComponent />
    </Suspense>
  );
}

export const apps: AppManifest[] = [
  {
    id: 'wechat-matrix',
    name: '公众号矩阵',
    description: '多公众号统一管理、AI 创作、定时发布、数据看板',
    icon: 'MessageSquare',
    entry: lazy(() => import('@/apps/wechat-matrix')),
    skill: 'wechat-matrix',
  },
];
