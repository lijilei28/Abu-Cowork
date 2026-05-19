/**
 * 公众号矩阵 — 远程 PHP 后端 API
 *
 * 对接远程 PHP 后端：https://mp.onniu.cn
 */

const BACKEND_URL = 'https://mp.onniu.cn';
const AUTH_TOKEN = '0282c7df0440b1719c9f3829c9eafa66e839ce66c67317eb0ecdaeae428fa9c4';
const REQUEST_TIMEOUT = 30000;

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const url = `${BACKEND_URL}${path}`;
  const headers: Record<string, string> = { Authorization: `Bearer ${AUTH_TOKEN}` };
  if (body) headers['Content-Type'] = 'application/json';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`${res.status} ${err}`);
    }
    return res.json() as Promise<T>;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('请求超时');
    }
    console.error('[wechat-matrix] API error:', method, path, err);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/* ===== 类型 ===== */

export interface AuthAccount {
  account_id: string;
  authorizer_appid: string;
  nick_name: string;
  head_img: string;
  auth_status: string;
  user_name: string;
  alias: string;
  qrcode_url: string;
  service_type: number;
  verify_type: number;
  fans_count: number;
}

export interface UnifiedAccount {
  id: string;
  source: 'manual' | 'auth';
  name: string;
  app_id: string;
  app_secret: string;
  type: 'subscription' | 'service';
  description: string;
  qr_code: string;
  head_img: string;
  alias: string;
  fans_count: number;
  auth_status: string;
  created_at: number;
  updated_at: number;
}

export interface WechatAccountBrief {
  account_id: string;
  nick_name: string;
  head_img: string;
  auth_status: string;
}

/* ===== 组件配置 API ===== */

export async function getComponentStatus(): Promise<{ configured: boolean; component_appid: string | null }> {
  return request('GET', '/component/status');
}

export async function configureComponent(config: {
  component_appid: string;
  component_appsecret: string;
  component_token: string;
  component_encoding_aes_key: string;
}): Promise<{ success: boolean }> {
  return request('POST', '/component/configure', config);
}

/* ===== 授权 API ===== */

export async function startAuth(accountId: string): Promise<{ success: boolean; auth_url: string }> {
  return request('POST', '/auth/start', { account_id: accountId });
}

export async function getPreAuthUrl(): Promise<{ success: boolean; auth_url: string }> {
  return request('POST', '/auth/start', {});
}

export async function getAuthStatus(accountId: string): Promise<{ authorized: boolean; auth_status: 'none' | 'pending' | 'authorized' | 'expired'; account?: AuthAccount }> {
  return request('GET', `/auth/status/${accountId}`);
}

export async function refreshAuth(accountId: string): Promise<{ success: boolean }> {
  return request('POST', `/auth/refresh/${accountId}`);
}

export async function revokeAuth(accountId: string): Promise<{ success: boolean }> {
  return request('POST', `/auth/revoke/${accountId}`);
}

export interface FansRefreshResult {
  account_id: string;
  nick_name: string;
  fans_count: number;
  success: boolean;
  error?: string;
}

export async function refreshFans(accountId?: string): Promise<{ results: FansRefreshResult[] }> {
  if (accountId) return request('POST', `/auth/refresh-fans/${accountId}`);
  return request('POST', '/auth/refresh-fans');
}

export async function getAuthAccounts(): Promise<{ accounts: AuthAccount[] }> {
  return request('GET', '/auth/list');
}

/* ===== 统一账号管理 API ===== */

export async function getUnifiedAccounts(): Promise<{ accounts: UnifiedAccount[] }> {
  return request('GET', '/accounts/list');
}

export async function addManualAccount(account: {
  name: string;
  app_id: string;
  app_secret: string;
  type: 'subscription' | 'service';
  description: string;
  qr_code: string;
}): Promise<{ success: boolean; id: string }> {
  return request('POST', '/accounts/add', account);
}

export async function updateManualAccount(id: string, updates: Partial<{
  name: string; app_id: string; app_secret: string;
  type: 'subscription' | 'service'; description: string; qr_code: string;
}>): Promise<{ success: boolean }> {
  return request('PUT', `/accounts/update/${id}`, updates);
}

export async function deleteAccount(id: string): Promise<{ success: boolean }> {
  return request('DELETE', `/accounts/delete/${id}`);
}

/* ===== 内容管理 API ===== */

export async function getUploadHistory(accountId?: string): Promise<{ history: unknown[] }> {
  return request('GET', `/api/wechat/upload/history${accountId ? '?account_id=' + accountId : ''}`);
}

export async function addDraft(accountId: string, article: {
  title: string; content: string; digest: string; author: string;
  thumb_media_id?: string; cover_url?: string;
}) {
  return request('POST', '/api/wechat/draft/add', { account_id: accountId, articles: [article] });
}

export async function submitPublish(accountId: string, mediaId: string) {
  return request('POST', '/api/wechat/freepublish/submit', { account_id: accountId, media_id: mediaId });
}

/* ===== 图片上传 ===== */

export async function uploadImage(file: File): Promise<{ success: boolean; url: string; filename: string }> {
  const formData = new FormData();
  formData.append('image', file);
  const url = `${BACKEND_URL}/api/upload/image`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${AUTH_TOKEN}` },
      body: formData,
      signal: controller.signal,
    });
    if (!res.ok) { const err = await res.text(); throw new Error(`${res.status} ${err}`); }
    return res.json();
  } finally { clearTimeout(timer); }
}

export async function uploadImageFromUrl(imageUrl: string): Promise<{ success: boolean; url: string; filename: string }> {
  return request('POST', '/api/upload/image-from-url', { url: imageUrl });
}
