import { useState, useEffect, useCallback } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { AuthAccount } from './api';
import { getAuthAccounts, refreshFans } from './api';
import EditorPage from './pages/Editor';

const TABS = [
  { id: 'dashboard', label: '数据看板' },
  { id: 'accounts', label: '账号管理' },
  { id: 'articles', label: '文章列表' },
  { id: 'schedule', label: '排期发布' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function WechatMatrixView() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [editingArticle, setEditingArticle] = useState(false);
  const [accounts, setAccounts] = useState<AuthAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadAccounts = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getAuthAccounts();
      setAccounts(res.accounts);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAccounts(); }, []);

  const handleRefreshFans = async () => {
    setRefreshing(true);
    try { await refreshFans(); await loadAccounts(); } catch { /* ignore */ }
    finally { setRefreshing(false); }
  };

  // 如果正在编辑文章，显示编辑器
  if (editingArticle) {
    return <EditorPage onBack={() => setEditingArticle(false)} />;
  }

  return (
    <div className="flex flex-col h-full">
      {/* Tab bar */}
      <div className="flex items-center gap-0.5 px-4 border-b border-[var(--abu-border)] bg-[var(--abu-bg-subtle)] shrink-0">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={[
              'px-4 py-2.5 text-[13px] font-medium border-b-2 transition-colors',
              activeTab === tab.id
                ? 'border-[var(--abu-clay)] text-[var(--abu-text-primary)]'
                : 'border-transparent text-[var(--abu-text-tertiary)] hover:text-[var(--abu-text-secondary)]',
            ].join(' ')}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto p-6">
        {error && (
          <div className="p-4 mb-4 rounded-lg bg-red-50 text-red-600 text-[13px]">
            连接后端失败: {error}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <Dashboard accounts={accounts} loading={loading} refreshing={refreshing} onRefreshFans={handleRefreshFans} />
        )}
        {activeTab === 'accounts' && (
          <AccountMgmt accounts={accounts} onRefresh={loadAccounts} />
        )}
        {activeTab === 'articles' && (
          <ArticleList onNewArticle={() => setEditingArticle(true)} />
        )}
        {activeTab === 'schedule' && <Schedule />}
      </div>
    </div>
  );
}

/* ===== 数据看板 ===== */

function Dashboard({ accounts, loading, refreshing, onRefreshFans }: {
  accounts: AuthAccount[];
  loading: boolean;
  refreshing: boolean;
  onRefreshFans: () => void;
}) {
  const totalFans = accounts.reduce((sum, a) => sum + (a.fans_count || 0), 0);
  const pendingCount = accounts.filter(a => a.auth_status !== 'authorized').length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: '关注总数', value: loading ? '--' : totalFans.toLocaleString() },
          { label: '账号数量', value: loading ? '--' : `${accounts.length} 个` },
          { label: '待完善', value: loading ? '--' : `${pendingCount} 个` },
        ].map((s) => (
          <div key={s.label} className="rounded-lg border border-[var(--abu-border)] p-4 bg-[var(--abu-bg-secondary)]">
            <div className="text-[12px] text-[var(--abu-text-muted)]">{s.label}</div>
            <div className="text-[24px] font-semibold text-[var(--abu-text-primary)] mt-1">{s.value}</div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-medium text-[var(--abu-text-primary)]">账号列表</h2>
        <button onClick={onRefreshFans} disabled={refreshing}
          className="px-3 py-1 text-[12px] rounded-lg bg-[var(--abu-clay)] text-white hover:opacity-90 disabled:opacity-40">
          {refreshing ? '同步中...' : '同步粉丝数'}
        </button>
      </div>

      {loading ? (
        <div className="text-[13px] text-[var(--abu-text-muted)] py-4">加载中...</div>
      ) : accounts.length === 0 ? (
        <div className="text-[13px] text-[var(--abu-text-muted)] py-4">暂无公众号，请先在"账号管理"中添加</div>
      ) : (
        <div className="space-y-2">
          {accounts.map((acc) => (
            <div key={acc.account_id} className="flex items-center justify-between rounded-lg border border-[var(--abu-border)] px-4 py-3 bg-[var(--abu-bg-secondary)]">
              <div className="flex items-center gap-3 min-w-0">
                {acc.head_img && (
                  <img src={acc.head_img} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--abu-text-primary)] truncate">
                    {acc.nick_name || acc.user_name || acc.authorizer_appid}
                  </div>
                  <div className="text-[11px] text-[var(--abu-text-muted)] mt-0.5">
                    粉丝: {(acc.fans_count ?? 0).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={[
                  'px-2 py-0.5 text-[11px] rounded-full',
                  acc.auth_status === 'authorized'
                    ? 'bg-green-50 text-green-600'
                    : 'bg-yellow-50 text-yellow-600',
                ].join(' ')}>
                  {acc.auth_status === 'authorized' ? '已授权' : '未授权'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ===== 账号管理 ===== */

function AccountMgmt({ accounts, onRefresh }: { accounts: AuthAccount[]; onRefresh: () => void }) {
  const [authing, setAuthing] = useState(false);
  const [authId, setAuthId] = useState('');

  const handleAuthNew = async () => {
    setAuthing(true);
    try {
      const { getPreAuthUrl } = await import('./api');
      const res = await getPreAuthUrl();
      if (res.auth_url) {
        openUrl(res.auth_url);
      }
    } catch (err) {
      // fallback: open redirect page
      openUrl('https://mp.onniu.cn/auth/redirect');
    } finally {
      setAuthing(false);
    }
  };

  const handleReAuth = async (accountId: string) => {
    try {
      const { startAuth } = await import('./api');
      const res = await startAuth(accountId);
      if (res.auth_url) {
        openUrl(res.auth_url);
      }
    } catch {
      openUrl('https://mp.onniu.cn/auth/redirect');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-medium text-[var(--abu-text-primary)]">公众号管理</h2>
        <button onClick={handleAuthNew} disabled={authing}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] rounded-lg bg-[var(--abu-clay)] text-white hover:opacity-90 disabled:opacity-40">
          {authing ? '请求中...' : '扫码授权'}
        </button>
      </div>

      {accounts.length === 0 ? (
        <div className="text-[13px] text-[var(--abu-text-muted)] py-8 text-center">
          暂无公众号，点击"扫码授权"添加
        </div>
      ) : (
        <div className="space-y-2">
          {accounts.map((acc) => (
            <div key={acc.account_id} className="flex items-center justify-between rounded-lg border border-[var(--abu-border)] px-4 py-3 bg-[var(--abu-bg-secondary)]">
              <div className="flex items-center gap-3 min-w-0">
                {acc.head_img && (
                  <img src={acc.head_img} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[var(--abu-text-primary)] truncate">
                    {acc.nick_name || acc.user_name || acc.authorizer_appid}
                  </div>
                  <div className="text-[11px] text-[var(--abu-text-muted)] mt-0.5">
                    原始ID: {acc.user_name || '--'} · 粉丝: {(acc.fans_count ?? 0).toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={[
                  'px-2 py-0.5 text-[11px] rounded-full',
                  acc.auth_status === 'authorized' ? 'bg-green-50 text-green-600' : 'bg-yellow-50 text-yellow-600',
                ].join(' ')}>
                  {acc.auth_status === 'authorized' ? '已授权' : '未授权'}
                </span>
                {acc.auth_status !== 'authorized' && (
                  <button onClick={() => handleReAuth(acc.account_id)}
                    className="px-2 py-0.5 text-[11px] rounded-md bg-[var(--abu-bg-hover)] text-[var(--abu-text-secondary)] hover:bg-[var(--abu-border)]">
                    重新授权
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ===== 文章列表 ===== */

function ArticleList({ onNewArticle }: { onNewArticle: () => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-[14px] font-medium text-[var(--abu-text-primary)]">文章列表</h2>
        <button onClick={onNewArticle}
          className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] rounded-lg bg-[var(--abu-clay)] text-white hover:opacity-90">
          新建文章
        </button>
      </div>
      <div className="text-[13px] text-[var(--abu-text-muted)] py-8 text-center">
        暂无文章，点击"新建文章"开始创作
      </div>
    </div>
  );
}

/* ===== 排期发布 ===== */

function Schedule() {
  return (
    <div className="space-y-4">
      <h2 className="text-[14px] font-medium text-[var(--abu-text-primary)]">排期发布</h2>
      <p className="text-[14px] text-[var(--abu-text-muted)]">排期发布</p>
      <p className="text-[12px] text-[var(--abu-text-muted)] mt-1">还需对接 PHP 后端</p>
    </div>
  );
}
