import { useEffect, useState, useCallback } from 'react';
import { toast } from 'sonner';
import { sharesApi, type ShareLink } from '../api/shares';
import ConfirmDialog from './ConfirmDialog';

const API_BASE = 'http://127.0.0.1:8000/api/v1';

// ===== 图标组件 (内联 SVG) =====
function IconCopy() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  );
}
function IconLink() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  );
}
function IconTrash() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  );
}
function IconEye() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );
}
function IconEyeOff() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  );
}
function IconShare() {
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
    </svg>
  );
}

// ===== 日期格式化 =====
function formatDate(iso: string | null): string {
  if (!iso) return '永不过期';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '永不过期';
  return d.toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
}
function isExpired(iso: string | null): boolean {
  if (!iso) return false;
  return new Date(iso) < new Date();
}

// ===== Props =====
interface ShareDialogProps {
  documentId: string;
  open: boolean;
  onClose: () => void;
}

export default function ShareDialog({ documentId, open, onClose }: ShareDialogProps) {
  // 列表
  const [links, setLinks] = useState<ShareLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [listError, setListError] = useState('');

  // 创建表单
  const [permission, setPermission] = useState<'viewer' | 'editor'>('viewer');
  const [hasPassword, setHasPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hasExpiry, setHasExpiry] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // 删除状态
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // ConfirmDialog
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  // 加载列表
  const loadLinks = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      const res = await sharesApi.list(documentId);
      setLinks(res.data);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403) {
        setListError('只有文档 Owner 才能管理分享链接');
      } else {
        setListError('加载分享链接失败');
      }
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    if (open) {
      loadLinks();
      // 重置创建表单
      setPermission('viewer');
      setHasPassword(false);
      setPassword('');
      setHasExpiry(false);
      setExpiresAt('');
      setCreateError('');
    }
  }, [open, loadLinks]);

  // 创建分享链接
  const handleCreate = async () => {
    setCreating(true);
    setCreateError('');
    try {
      const res = await sharesApi.create(documentId, {
        permission_level: permission,
        password: hasPassword && password ? password : undefined,
        expires_at: hasExpiry && expiresAt ? new Date(expiresAt).toISOString() : undefined,
      });
      // 刷新列表
      await loadLinks();
      // 复制新 token
      const shareUrl = `${API_BASE}/share/access?token=${res.data.token}`;
      await navigator.clipboard.writeText(shareUrl);
      toast.success('链接已生成并复制到剪贴板');
      // 重置表单
      setPermission('viewer');
      setHasPassword(false);
      setPassword('');
      setHasExpiry(false);
      setExpiresAt('');
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      const msg =
        status === 403 ? '无权限创建分享链接' :
        status === 400 ? '请求参数错误' :
        '创建失败，请检查网络连接';
      setCreateError(msg);
    } finally {
      setCreating(false);
    }
  };

  // 删除 - 触发确认对话框
  const handleDelete = (shareId: string) => {
    setDeleteTarget(shareId);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletingId(deleteTarget);
    try {
      await sharesApi.delete(documentId, deleteTarget);
      setLinks((prev) => prev.filter((l) => l.id !== deleteTarget));
      toast.success('分享链接已删除');
    } catch {
      toast.error('删除失败');
    } finally {
      setDeletingId(null);
      setDeleteTarget(null);
    }
  };

  // 复制链接
  const copyShareUrl = async (token: string) => {
    const shareUrl = `${API_BASE}/share/access?token=${token}`;
    await navigator.clipboard.writeText(shareUrl);
    toast.success('已复制到剪贴板');
  };

  // 对话框关闭
  if (!open) return null;

  return (
    <>
      {/* ===== 遮罩 + 对话框 ===== */}
      <div className="fixed inset-0 z-50 flex items-center justify-center">
        {/* 背景遮罩 */}
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

        {/* 对话框卡片 */}
        <div
          className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col mx-4 animate-scale-in"
          onClick={(e) => e.stopPropagation()}
        >
          {/* 头部 */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-indigo-600"><IconShare /></span>
              <h2 className="text-lg font-semibold text-gray-900">分享文档</h2>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 text-xl leading-none p-1 rounded-full hover:bg-gray-100 transition"
            >
              ×
            </button>
          </div>

          {/* 内容 */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
            {/* ===== 错误提示 ===== */}
            {listError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
                {listError}
              </div>
            )}

            {/* ===== 已有分享链接 ===== */}
            <div>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                已有分享链接 {links.length > 0 && `(${links.length})`}
              </h3>

              {loading ? (
                <div className="text-center py-8 text-gray-400 text-sm">加载中...</div>
              ) : links.length === 0 && !listError ? (
                <div className="text-center py-8 text-gray-400 text-sm border border-dashed border-gray-200 rounded-lg">
                  暂无分享链接
                </div>
              ) : (
                <div className="space-y-2">
                  {links.map((link) => {
                    const expired = isExpired(link.expires_at);
                    return (
                      <div
                        key={link.id}
                        className={`border rounded-lg p-3 transition ${
                          expired ? 'border-red-200 bg-red-50/50 opacity-60' : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            {/* Token 行 */}
                            <div className="flex items-center gap-2 mb-1">
                              <code className="text-xs font-mono bg-gray-100 px-2 py-0.5 rounded text-gray-700">
                                {link.token.slice(0, 8)}...
                              </code>
                              <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${
                                link.permission_level === 'editor'
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-blue-100 text-blue-700'
                              }`}>
                                {link.permission_level === 'editor' ? '可编辑' : '只读'}
                              </span>
                              {expired && (
                                <span className="text-xs px-1.5 py-0.5 rounded-full bg-red-100 text-red-600 font-medium">
                                  已过期
                                </span>
                              )}
                            </div>
                            {/* 元信息 */}
                            <div className="text-xs text-gray-400 flex gap-3">
                              <span>⏱ {formatDate(link.expires_at)}</span>
                              <span>👁 {link.access_count} 次访问</span>
                            </div>
                          </div>

                          {/* 操作按钮 */}
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {/* 复制 */}
                            <button
                              onClick={() => copyShareUrl(link.token)}
                              className="p-1.5 text-gray-400 hover:text-primary-600 hover:bg-indigo-50 rounded-md transition"
                              title="复制链接"
                            >
                              <IconCopy />
                            </button>
                            {/* 删除 */}
                            <button
                              onClick={() => handleDelete(link.id)}
                              disabled={deletingId === link.id}
                              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition disabled:opacity-50"
                              title="删除"
                            >
                              {deletingId === link.id ? (
                                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                              ) : (
                                <IconTrash />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* ===== 分隔线 ===== */}
            <div className="border-t border-gray-100" />

            {/* ===== 创建新分享 ===== */}
            <div>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                创建新分享链接
              </h3>

              {createError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg mb-3">
                  {createError}
                </div>
              )}

              <div className="space-y-4">
                {/* 权限选择 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">权限级别</label>
                  <select
                    value={permission}
                    onChange={(e) => setPermission(e.target.value as 'viewer' | 'editor')}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-indigo-500 outline-none"
                  >
                    <option value="viewer">只读 (Viewer) — 只能查看</option>
                    <option value="editor">可编辑 (Editor) — 可以修改内容</option>
                  </select>
                </div>

                {/* 密码保护 */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => { setHasPassword(!hasPassword); if (hasPassword) setPassword(''); }}
                    className={`relative w-10 h-5 rounded-full transition-colors duration-200 flex-shrink-0 ${
                      hasPassword ? 'bg-indigo-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        hasPassword ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  <label className="text-sm font-medium text-gray-700 cursor-pointer" onClick={() => setHasPassword(!hasPassword)}>
                    密码保护
                  </label>
                </div>

                {hasPassword && (
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="设置访问密码 (至少4位)"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-10 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <IconEyeOff /> : <IconEye />}
                    </button>
                  </div>
                )}

                {/* 过期时间 */}
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => { setHasExpiry(!hasExpiry); if (hasExpiry) setExpiresAt(''); }}
                    className={`relative w-10 h-5 rounded-full transition-colors duration-200 flex-shrink-0 ${
                      hasExpiry ? 'bg-indigo-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                        hasExpiry ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                  <label className="text-sm font-medium text-gray-700 cursor-pointer" onClick={() => setHasExpiry(!hasExpiry)}>
                    设置过期时间
                  </label>
                </div>

                {hasExpiry && (
                  <input
                    type="datetime-local"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    min={new Date().toISOString().slice(0, 16)}
                  />
                )}
              </div>
            </div>
          </div>

          {/* 底部操作栏 */}
          <div className="px-6 py-4 border-t border-gray-100 flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium transition"
            >
              关闭
            </button>
            <button
              onClick={handleCreate}
              disabled={creating || (hasPassword && password.length < 1)}
              className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium transition flex items-center justify-center gap-2"
            >
              {creating ? (
                <>
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  生成中...
                </>
              ) : (
                <>
                  <IconLink />
                  生成分享链接
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Confirm 对话框 */}
      {deleteTarget && (
        <ConfirmDialog
          message="确定要删除这个分享链接吗？此操作不可撤销。"
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </>
  );
}
