/**
 * 公众号矩阵 — 文章编辑器
 * 参照 AionUi 编辑器设计，使用 markdown-it + applyTheme 双阶段渲染
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import { addDraft, getAuthAccounts, submitPublish } from '../api';
import { THEMES, THEME_GROUPS, type Theme } from '../lib/themes';
import { md, preprocessMarkdown, applyTheme } from '../lib/markdown';
import {
  Send, Smartphone, Tablet, Monitor, Copy, Check, Download,
  ChevronDown, Image, FileText, Tags, User, AlignLeft, Eye,
  Bookmark, PanelRightClose, PanelRightOpen, ArrowLeft
} from 'lucide-react';

const R = {
  bg: '#fbfbfd', text: '#1d1d1f', textSecondary: '#86868b',
  textMuted: '#6e6e73', accent: '#0066cc', success: '#34c759',
  border: 'rgba(0,0,0,0.08)', borderLight: 'rgba(0,0,0,0.04)',
  glassBg: 'rgba(255,255,255,0.70)', glassBorder: 'rgba(0,0,0,0.06)',
  panelBg: '#ffffff', panelShadowLg: '0 8px 32px rgba(0,0,0,0.08)',
  font: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  fontMono: '"SF Mono", Menlo, Monaco, Consolas, monospace',
};

function ThemeSwatch({ styles }: { styles: Record<string, string> }) {
  const bg = (styles.container || '').match(/background-color:\s*([^;!]+)/i)?.[1] || '#fff';
  const textColor = (styles.p || '').match(/color:\s*([^;!]+)/i)?.[1] || '#333';
  const h1Color = (styles.h1 || '').match(/color:\s*([^;!]+)/i)?.[1] || textColor;
  const accentColor = (styles.a || styles.blockquote || '').match(/color:\s*([^;!]+)/i)?.[1] || h1Color;
  return (
    <div className="flex gap-0.5 h-5 rounded-md overflow-hidden border border-[#00000015]" style={{ width: 48 }}>
      <div className="flex-1" style={{ backgroundColor: bg }} />
      <div className="flex-1" style={{ backgroundColor: h1Color }} />
      <div className="flex-1" style={{ backgroundColor: accentColor }} />
      <div className="flex-1" style={{ backgroundColor: textColor }} />
    </div>
  );
}

type DeviceType = 'mobile' | 'tablet' | 'pc';

function DeviceShell({ device, children }: { device: DeviceType; children: React.ReactNode }) {
  const isMobile = device === 'mobile';
  const isTablet = device === 'tablet';
  return (
    <div className="relative flex flex-col box-border transition-all duration-500 mx-auto" style={{
      width: isMobile ? 375 : isTablet ? 768 : '100%',
      maxWidth: isMobile ? 375 : isTablet ? 768 : 780,
      background: device === 'pc' ? 'transparent' : 'linear-gradient(135deg, #e4e7ec 0%, #d5d9e2 20%, #eef0f5 50%, #d8dce5 80%, #c5cbd6 100%)',
      borderRadius: (isMobile ? 44 : isTablet ? 24 : 16) + 8,
      padding: isMobile ? '12px 8px' : isTablet ? '8px 8px' : '8px 0',
      boxShadow: device === 'pc' ? 'none' : 'inset 0 0 3px rgba(255,255,255,0.8),inset 0 0 1px 1px rgba(255,255,255,0.9),inset 0 -2px 6px rgba(100,110,130,0.3),0 12px 32px 0 rgba(0,0,0,0.15),0 24px 48px 0 rgba(0,0,0,0.1),0 0 80px rgba(255,255,255,0.8)',
    }}>
      {isMobile && (
        <div className="relative z-10 flex justify-center" style={{ padding: '12px 0 8px' }}>
          <div className="rounded-full bg-black flex items-center justify-center gap-6" style={{ width: 150, height: 28 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(255,255,255,0.15)' }} />
            <div style={{ width: 50, height: 5, borderRadius: 9999, background: 'rgba(255,255,255,0.2)' }} />
          </div>
        </div>
      )}
      <div className="relative flex-1 min-h-0 overflow-hidden bg-white" style={{
        borderRadius: isMobile ? 38 : isTablet ? 20 : 12,
        boxShadow: device === 'pc' ? 'none' : 'inset 0 0 0 1px rgba(0,0,0,0.05)',
      }}>
        <div className="overflow-y-auto" style={{
          height: isMobile ? 640 : isTablet ? 800 : 'auto', minHeight: 400,
          overscrollBehavior: 'contain', borderRadius: isMobile ? 36 : isTablet ? 18 : 10,
        }}>
          {children}
        </div>
      </div>
      {isMobile && (
        <div className="flex justify-center py-3">
          <div style={{ width: 130, height: 5, borderRadius: 9999, background: 'rgba(0,0,0,0.8)', backdropFilter: 'invert(1)' }} />
        </div>
      )}
    </div>
  );
}
export default function EditorPage({ onBack }: { onBack: () => void }) {
  const [title, setTitle] = useState('');
  const [contentMd, setContentMd] = useState('');
  const [digest, setDigest] = useState('');
  const [tags, setTags] = useState('');
  const [author, setAuthor] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [previewDevice, setPreviewDevice] = useState<DeviceType>('pc');
  const [activeTheme, setActiveTheme] = useState(THEMES.find(t => t.id === 'apple') || THEMES[0]);
  const [isThemeOpen, setIsThemeOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [scrollSync, setScrollSync] = useState(true);
  const [showEditor, setShowEditor] = useState(true);
  const [themeSearch, setThemeSearch] = useState('');
  const [wechatAccounts, setWechatAccounts] = useState<{ account_id: string; nick_name: string }[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const [uploadMsg, setUploadMsg] = useState('');
  const [renderedHtml, setRenderedHtml] = useState('');
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef<HTMLDivElement>(null);
  const [lastMediaId, setLastMediaId] = useState('');

  useEffect(() => {
    getAuthAccounts().then(accs => {
      if (accs && accs.length > 0) {
        const list = accs.map((a: any) => ({ account_id: a.account_id, nick_name: a.nick_name || a.user_name || a.authorizer_appid }));
        setWechatAccounts(list);
        if (!selectedAccountId) setSelectedAccountId(list[0].account_id);
      }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (themeRef.current && !themeRef.current.contains(e.target as Node)) setIsThemeOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const activeThemeData = THEMES.find(t => t.id === activeTheme.id) || THEMES[0];

  /* use markdown-it + applyTheme like AionUi */
  useEffect(() => {
    if (!contentMd) { setRenderedHtml(''); return; }
    const processed = preprocessMarkdown(contentMd);
    const rawHtml = md.render(processed);
    const themedHtml = applyTheme(rawHtml, activeTheme.id);
    setRenderedHtml(themedHtml);
  }, [contentMd, activeTheme.id]);

  const filteredGroups = useCallback(() => {
    if (!themeSearch.trim()) return THEME_GROUPS;
    const q = themeSearch.toLowerCase();
    return THEME_GROUPS.map(g => ({ ...g, themes: g.themes.filter(t => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)) })).filter(g => g.themes.length > 0);
  }, [themeSearch]);

  const stats = useCallback(() => ({ chars: contentMd.length, paras: contentMd.split('\n').filter(l => l.trim()).length }), [contentMd]);

  const handleEditorScroll = useCallback(() => {
    if (!scrollSync || !editorRef.current || !previewRef.current) return;
    const ratio = editorRef.current.scrollTop / (editorRef.current.scrollHeight - editorRef.current.clientHeight);
    if (previewRef.current.scrollHeight > previewRef.current.clientHeight) previewRef.current.scrollTop = ratio * (previewRef.current.scrollHeight - previewRef.current.clientHeight);
  }, [scrollSync]);

  const handlePreviewScroll = useCallback(() => {
    if (!scrollSync || !editorRef.current || !previewRef.current) return;
    const ratio = previewRef.current.scrollTop / (previewRef.current.scrollHeight - previewRef.current.clientHeight);
    if (editorRef.current.scrollHeight > editorRef.current.clientHeight) editorRef.current.scrollTop = ratio * (editorRef.current.scrollHeight - editorRef.current.clientHeight);
  }, [scrollSync]);

  const handleExportHtml = useCallback(() => {
    if (!renderedHtml) return;
    const fullHtml = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>' + (title || '文章导出') + '</title>\n</head>\n<body>' + renderedHtml + '</body>\n</html>';
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = (title || 'article') + '.html'; a.click();
    URL.revokeObjectURL(url);
  }, [renderedHtml, title]);

  const handleCopyHtml = useCallback(async () => {
    if (!renderedHtml) return;
    try { await navigator.clipboard.writeText(renderedHtml); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
  }, [renderedHtml]);

  const handleUploadDraft = async () => {
    if (!selectedAccountId || !title.trim()) return;
    setUploadStatus('uploading'); setUploadMsg('正在上传草稿...');
    try {
      const res = await addDraft(selectedAccountId, {
        title: title.trim(), content: renderedHtml || contentMd,
        digest: digest || contentMd.slice(0, 120).replace(/[#*\n]/g, ''),
        author: author || 'AI', cover_url: coverUrl,
      });
      const mediaId = (res as any)?.media_id || '';
      if (mediaId) setLastMediaId(mediaId);
      setUploadStatus('success'); setUploadMsg('草稿已上传');
      setTimeout(() => { setUploadStatus('idle'); setUploadMsg(''); }, 4000);
    } catch { setUploadStatus('error'); setUploadMsg('上传失败'); }
  };

  const handlePublish = async () => {
    if (!selectedAccountId || !title.trim()) return;
    setUploadStatus('uploading'); setUploadMsg('正在上传并发布...');
    try {
      const draftRes = await addDraft(selectedAccountId, {
        title: title.trim(), content: renderedHtml || contentMd,
        digest: digest || contentMd.slice(0, 120).replace(/[#*\n]/g, ''),
        author: author || 'AI', cover_url: coverUrl,
      });
      const mediaId = (draftRes as any)?.media_id || lastMediaId;
      if (!mediaId) { setUploadStatus('error'); setUploadMsg('获取 media_id 失败'); return; }
      await submitPublish(selectedAccountId, mediaId);
      setUploadStatus('success'); setUploadMsg('发布成功');
      setTimeout(() => { setUploadStatus('idle'); setUploadMsg(''); }, 4000);
    } catch { setUploadStatus('error'); setUploadMsg('发布失败'); }
  };
  const groups = filteredGroups();

  return (
    <div className="flex flex-col h-full" style={{ background: R.bg, fontFamily: R.font }}>
      {/* Header */}
      <div className="flex-shrink-0 z-[90]" style={{ background: R.glassBg, backdropFilter: 'blur(30px)', borderBottom: `1px solid ${R.glassBorder}` }}>
        {/* Row 1 */}
        <div className="flex items-center justify-between px-4 py-2">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button onClick={onBack} className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium hover:bg-black/5 transition-colors cursor-pointer" style={{ color: R.textSecondary }}>
              <ArrowLeft size={15} /> 返回
            </button>
            <input value={title} onChange={e => setTitle(e.target.value)} placeholder="输入文章标题..."
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-lg font-semibold" style={{ color: R.text }} />
            {uploadStatus !== 'idle' && (
              <span className="text-xs font-medium whitespace-nowrap" style={{ color: uploadStatus === 'success' ? R.success : uploadStatus === 'error' ? '#ef4444' : R.textSecondary }}>
                {uploadMsg}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {/* Theme */}
            <div className="relative" ref={themeRef}>
              <button onClick={() => setIsThemeOpen(!isThemeOpen)}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded-full text-xs font-medium border transition-all hover:bg-black/5 cursor-pointer"
                style={{ borderColor: R.border, color: R.text }}>
                <ThemeSwatch styles={activeThemeData.styles} />
                <span className="hidden sm:inline">{activeThemeData.name}</span>
                <ChevronDown size={12} className={`transition-transform ${isThemeOpen ? 'rotate-180' : ''}`} />
              </button>
              {isThemeOpen && (
                <div className="absolute right-0 top-full mt-1 z-50 w-72 rounded-xl overflow-hidden shadow-lg border"
                  style={{ background: R.panelBg, borderColor: R.border, maxHeight: 400 }}>
                  <div className="p-2 border-b" style={{ borderColor: R.borderLight }}>
                    <input value={themeSearch} onChange={e => setThemeSearch(e.target.value)} placeholder="搜索主题..."
                      className="w-full px-3 py-1.5 rounded-lg text-xs border-none outline-none" style={{ background: '#f5f5f7', color: R.text }} autoFocus />
                  </div>
                  <div className="overflow-y-auto" style={{ maxHeight: 320 }}>
                    {groups.map(group => (
                      <div key={group.label}>
                        <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: R.textMuted, background: '#fafafa' }}>{group.label}</div>
                        {group.themes.map(theme => (
                          <button key={theme.id} onClick={() => { setActiveTheme(theme); setIsThemeOpen(false); setThemeSearch(''); }}
                            className="w-full flex items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-black/5 cursor-pointer"
                            style={{ background: activeThemeData.id === theme.id ? 'rgba(0,102,204,0.06)' : 'transparent' }}>
                            <ThemeSwatch styles={theme.styles} />
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-medium truncate" style={{ color: R.text }}>{theme.name}</div>
                              <div className="text-[11px] truncate" style={{ color: R.textMuted }}>{theme.description}</div>
                            </div>
                            {activeThemeData.id === theme.id && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: R.accent }} />}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="w-px h-5" style={{ background: 'rgba(0,0,0,0.1)' }} />
            {/* Device */}
            <div className="flex rounded-full p-0.5" style={{ background: 'rgba(0,0,0,0.03)' }}>
              {([{ key: 'mobile' as DeviceType, icon: Smartphone, title: '手机' },
                 { key: 'tablet' as DeviceType, icon: Tablet, title: '平板' },
                 { key: 'pc' as DeviceType, icon: Monitor, title: '桌面' }]).map(({ key, icon: Icon, title }) => (
                <button key={key} onClick={() => setPreviewDevice(key)}
                  className="flex items-center justify-center p-1.5 rounded-full transition-all cursor-pointer"
                  style={{ background: previewDevice === key ? R.panelBg : 'transparent', boxShadow: previewDevice === key ? '0 1px 3px rgba(0,0,0,0.1)' : 'none', color: previewDevice === key ? R.text : R.textSecondary }}
                  title={title}>
                  <Icon size={15} />
                </button>
              ))}
            </div>
            <div className="w-px h-5" style={{ background: 'rgba(0,0,0,0.1)' }} />
            <button onClick={() => setScrollSync(!scrollSync)} title="滚动同步"
              className="flex items-center p-1.5 rounded-full transition-all cursor-pointer"
              style={{ color: scrollSync ? R.accent : R.textSecondary, background: scrollSync ? 'rgba(0,102,204,0.08)' : 'transparent' }}>
              {scrollSync ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
            </button>
            <button onClick={() => setShowEditor(!showEditor)} title="显示/隐藏编辑器"
              className="flex items-center p-1.5 rounded-full transition-all cursor-pointer" style={{ color: showEditor ? R.accent : R.textSecondary }}>
              <FileText size={14} />
            </button>
            <button onClick={handleCopyHtml} title="复制渲染 HTML"
              className="flex items-center p-1.5 rounded-full transition-all cursor-pointer" style={{ color: R.textSecondary }}>
              {copied ? <Check size={14} style={{ color: R.success }} /> : <Copy size={14} />}
            </button>
            <button onClick={handleExportHtml} title="导出 HTML"
              className="flex items-center p-1.5 rounded-full transition-all cursor-pointer" style={{ color: R.textSecondary }}>
              <Download size={14} />
            </button>
            <div className="w-px h-5" style={{ background: 'rgba(0,0,0,0.1)' }} />
            <select value={selectedAccountId} onChange={e => setSelectedAccountId(e.target.value)}
              className="text-xs rounded-full px-2.5 py-1.5 border outline-none cursor-pointer"
              style={{ borderColor: R.border, color: R.text, background: R.panelBg, maxWidth: 120 }}>
              {wechatAccounts.length === 0 && <option value="">无公众号</option>}
              {wechatAccounts.map(acc => <option key={acc.account_id} value={acc.account_id}>{acc.nick_name}</option>)}
            </select>
            <button onClick={handleUploadDraft} disabled={uploadStatus === 'uploading' || !selectedAccountId || !title.trim()}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-all disabled:opacity-40 cursor-pointer"
              style={{ background: 'rgba(0,0,0,0.05)', color: R.text }}>
              <Bookmark size={13} />存草稿
            </button>
            <button onClick={handlePublish} disabled={uploadStatus === 'uploading' || !selectedAccountId || !title.trim()}
              className="flex items-center gap-1 px-4 py-1.5 rounded-full text-xs font-medium text-white transition-all disabled:opacity-40 cursor-pointer" style={{ background: '#07C160' }}>
              <Send size={13} />发布
            </button>
          </div>
        </div>
        {/* Row 2 */}
        <div className="flex items-center gap-3 px-4 pb-2 flex-wrap">
          <div className="flex items-center gap-1.5"><Tags size={12} style={{ color: R.textMuted }} />
            <input value={tags} onChange={e => setTags(e.target.value)} placeholder="标签（逗号分隔）" className="text-xs bg-transparent border-none outline-none" style={{ color: R.text, width: 120 }} /></div>
          <div className="w-px h-4" style={{ background: 'rgba(0,0,0,0.06)' }} />
          <div className="flex items-center gap-1.5"><User size={12} style={{ color: R.textMuted }} />
            <input value={author} onChange={e => setAuthor(e.target.value)} placeholder="作者" className="text-xs bg-transparent border-none outline-none" style={{ color: R.text, width: 80 }} /></div>
          <div className="w-px h-4" style={{ background: 'rgba(0,0,0,0.06)' }} />
          <div className="flex items-center gap-1.5 flex-1 min-w-0"><AlignLeft size={12} style={{ color: R.textMuted }} />
            <input value={digest} onChange={e => setDigest(e.target.value)} placeholder="摘要（选填）" className="flex-1 min-w-0 text-xs bg-transparent border-none outline-none" style={{ color: R.text }} /></div>
          <div className="flex items-center gap-1.5"><Image size={12} style={{ color: R.textMuted }} />
            <input value={coverUrl} onChange={e => setCoverUrl(e.target.value)} placeholder="封面图 URL" className="text-xs bg-transparent border-none outline-none" style={{ color: R.text, width: 120 }} />
            {coverUrl && <div className="w-7 h-7 rounded overflow-hidden flex-shrink-0" style={{ border: '1px solid rgba(0,0,0,0.08)' }}><img src={coverUrl} alt="" className="w-full h-full object-cover" /></div>}</div>
        </div>
      </div>
      {/* Main Content */}
      <main className="flex-1 flex min-h-0 gap-0">
        {showEditor && (
          <div className="flex flex-col flex-shrink-0 border-r" style={{ width: '45%', borderColor: R.border }}>
            <div className="flex items-center justify-between px-4 py-1.5" style={{ borderBottom: `1px solid ${R.borderLight}` }}>
              <span className="text-xs font-medium" style={{ color: R.textMuted }}>Markdown</span>
              <span className="text-[11px]" style={{ color: R.textMuted }}>{stats().chars} 字 | {stats().paras} 段</span>
            </div>
            <div className="flex-1 relative">
              <textarea ref={editorRef} value={contentMd} onChange={e => setContentMd(e.target.value)}
                onScroll={handleEditorScroll} placeholder="在这里输入 Markdown 内容..."
                className="w-full h-full resize-none border-none outline-none p-4 text-sm leading-relaxed"
                style={{ background: 'transparent', color: R.text, fontFamily: R.fontMono, lineHeight: 1.7 }} spellCheck={false} />
              <div className="absolute bottom-0 left-0 right-0 pointer-events-none" style={{ height: 48, background: 'linear-gradient(transparent, rgba(251,251,253,0.9))' }} />
            </div>
          </div>
        )}
        {/* Preview */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between px-4 py-1.5" style={{ borderBottom: `1px solid ${R.borderLight}` }}>
            <span className="text-xs font-medium" style={{ color: R.textMuted }}><Eye size={12} className="inline mr-1" />预览</span>
            <span className="text-[11px]" style={{ color: R.textMuted }}>{activeThemeData.name} · {previewDevice === 'mobile' ? '手机' : previewDevice === 'tablet' ? '平板' : '桌面'}</span>
          </div>
          <div className="flex-1 overflow-hidden flex items-start justify-center p-4 lg:p-6">
            {renderedHtml ? (
              <DeviceShell device={previewDevice}>
                <div ref={previewRef} onScroll={handlePreviewScroll} className="px-4 py-4" style={{ fontFamily: R.font }}
                  dangerouslySetInnerHTML={{ __html: renderedHtml }} />
              </DeviceShell>
            ) : (
              <div className="flex flex-col items-center justify-center h-full gap-3" style={{ paddingTop: '15%' }}>
                <FileText size={32} style={{ color: R.border }} />
                <span className="text-sm" style={{ color: R.textMuted }}>输入 Markdown 开始编辑...</span>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
