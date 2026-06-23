import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuthStore } from '../store/auth';

// ===== 类型定义 =====

interface AdminStats {
  total_users: number;
  total_workspaces: number;
  total_documents: number;
  total_blocks: number;
}

interface AdminUser {
  id: string;
  email: string;
  name: string;
  is_active: boolean;
  is_admin: boolean;
  created_at: string;
}

interface AdminDocument {
  id: string;
  title: string;
  workspace_id: string;
  is_folder: boolean;
  created_by: string | null;
  created_by_name: string;
  created_by_email: string;
  created_at: string;
}

interface BlockContent {
  id: string;
  block_type: string;
  content: Record<string, unknown>;
  position: number;
}

interface DocumentContent {
  id: string;
  title: string;
  created_by_name: string;
  created_by_email: string;
  created_at: string;
  blocks: BlockContent[];
}

// ===== API =====

const BASE = 'http://127.0.0.1:8000';

async function apiCall(path: string, method = 'GET', body?: unknown) {
  const token = localStorage.getItem('access_token');
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 403) {
    toast.error('无管理员权限');
    throw new Error('Forbidden');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Request failed' }));
    throw new Error(err.detail || 'Request failed');
  }
  return res.json();
}

type Tab = 'overview' | 'users' | 'documents';

export default function AdminPanel() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const [tab, setTab] = useState<Tab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [documents, setDocuments] = useState<AdminDocument[]>([]);
  const [loading, setLoading] = useState(false);

  // 用户筛选：url 参数 ?user_id=xxx 或手动切换
  const filterUserId = searchParams.get('user_id') || '';

  // 切换筛选用户时同时更新 URL
  const setFilterUser = (uid: string) => {
    const p = new URLSearchParams(searchParams);
    if (uid) p.set('user_id', uid); else p.delete('user_id');
    setSearchParams(p, { replace: true });
  };

  useEffect(() => {
    if (!isAdmin) { navigate('/dashboard'); return; }
    loadTab(tab);
  }, [tab, filterUserId, isAdmin]);

  const loadTab = async (t: Tab) => {
    setLoading(true);
    try {
      if (t === 'overview') {
        const s = await apiCall('/api/v1/admin/statistics');
        setStats(s);
      } else if (t === 'users') {
        const u = await apiCall('/api/v1/admin/users');
        setUsers(u);
      } else if (t === 'documents') {
        const q = filterUserId ? `?user_id=${encodeURIComponent(filterUserId)}` : '';
        const d = await apiCall(`/api/v1/admin/documents${q}`);
        setDocuments(d);
      }
    } catch { /* toast handled in apiCall */ }
    finally { setLoading(false); }
  };

  // 刷新并切换到指定 tab
  const goTab = (t: Tab, userId?: string) => {
    if (userId) setFilterUser(userId);
    setTab(t);
  };

  // ===== 用户操作 =====
  const toggleUser = async (userId: string, activate: boolean) => {
    try {
      await apiCall(`/api/v1/admin/users/${userId}/status`, 'PUT', { is_active: activate });
      toast.success(activate ? '用户已启用' : '用户已禁用');
      loadTab('users');
    } catch { /* handled */ }
  };

  const deleteUser = async (userId: string, userName: string) => {
    if (!confirm(`确定删除用户「${userName}」？此操作不可撤销。`)) return;
    try {
      await apiCall(`/api/v1/admin/users/${userId}`, 'DELETE');
      toast.success('用户已删除');
      loadTab('users');
    } catch { /* handled */ }
  };

  // ===== 文档操作 =====
  const deleteDoc = async (docId: string, docTitle: string) => {
    if (!confirm(`确定删除文档「${docTitle}」？此操作不可撤销。`)) return;
    try {
      await apiCall(`/api/v1/admin/documents/${docId}`, 'DELETE');
      toast.success('文档已删除');
      loadTab('documents');
    } catch { /* handled */ }
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      {/* 顶部导航 */}
      <header className="bg-white border-b border-slate-200 flex-shrink-0">
        <div className="px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate('/dashboard')} className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-sm font-bold text-slate-900">管理后台</h1>
              <p className="text-[10px] text-slate-400">系统管理员面板</p>
            </div>
          </div>
          <span className="text-[10px] bg-red-50 text-red-600 border border-red-200 px-2.5 py-1 rounded-full font-medium">
            🔒 管理员模式
          </span>
        </div>

        {/* Tab 切换 */}
        <div className="px-6 flex gap-1 border-t border-slate-100">
          {([
            ['overview', '📊 概览'],
            ['users', '👤 用户管理'],
            ['documents', '📄 文档管理'],
          ] as [Tab, string][]).map(([key, label]) => (
            <button
              key={key}
              onClick={() => goTab(key)}
              className={`px-4 py-2.5 text-xs font-medium transition-colors border-b-2 -mb-px ${
                tab === key
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* 主体内容 */}
      <main className="flex-1 overflow-y-auto px-6 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : tab === 'overview' && stats ? (
          <OverviewTab stats={stats} />
        ) : tab === 'users' ? (
          <UsersTab users={users} onToggle={toggleUser} onDelete={deleteUser} onViewDocs={(uid) => goTab('documents', uid)} />
        ) : tab === 'documents' ? (
          <DocumentsTab
            documents={documents}
            users={users}
            filterUserId={filterUserId}
            onFilterChange={setFilterUser}
            onDelete={deleteDoc}
          />
        ) : null}
      </main>
    </div>
  );
}

/* ===== 概览页 ===== */
function OverviewTab({ stats }: { stats: AdminStats }) {
  const cards = [
    { label: '用户总数', value: stats.total_users, icon: '👤', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    { label: '工作区', value: stats.total_workspaces, icon: '📁', color: 'bg-green-50 text-green-700 border-green-200' },
    { label: '文档', value: stats.total_documents, icon: '📄', color: 'bg-purple-50 text-purple-700 border-purple-200' },
    { label: 'Block 数', value: stats.total_blocks, icon: '📝', color: 'bg-amber-50 text-amber-700 border-amber-200' },
  ];

  return (
    <div className="max-w-3xl">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className={`${c.color} rounded-xl border p-4`}>
            <p className="text-2xl mb-1">{c.icon}</p>
            <p className="text-2xl font-bold">{c.value.toLocaleString()}</p>
            <p className="text-xs opacity-70 mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-slate-800 mb-4">管理员操作指南</h2>
        <div className="space-y-3 text-xs text-slate-600">
          <p>• <b>用户管理</b>：查看所有注册用户，可启用/禁用或删除用户账号。点击「文档」快速跳转该用户的所有文档。</p>
          <p>• <b>文档管理</b>：查看平台所有文档，可按用户筛选，支持预览文档内容。</p>
          <p>• <b>安全提醒</b>：删除操作不可撤销，请谨慎使用管理员权限。</p>
        </div>
      </div>
    </div>
  );
}

/* ===== 用户管理页 ===== */
function UsersTab({
  users,
  onToggle,
  onDelete,
  onViewDocs,
}: {
  users: AdminUser[];
  onToggle: (id: string, activate: boolean) => void;
  onDelete: (id: string, name: string) => void;
  onViewDocs: (userId: string) => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="text-left px-4 py-3 font-semibold text-slate-600">用户</th>
              <th className="text-left px-4 py-3 font-semibold text-slate-600">Email</th>
              <th className="text-center px-4 py-3 font-semibold text-slate-600">角色</th>
              <th className="text-center px-4 py-3 font-semibold text-slate-600">状态</th>
              <th className="text-left px-4 py-3 font-semibold text-slate-600">注册时间</th>
              <th className="text-right px-4 py-3 font-semibold text-slate-600">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                <td className="px-4 py-3">
                  <span className="font-medium text-slate-800">{u.name}</span>
                </td>
                <td className="px-4 py-3 text-slate-500">{u.email}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-medium ${
                    u.is_admin ? 'bg-red-50 text-red-600 border border-red-200' : 'bg-slate-100 text-slate-500'
                  }`}>
                    {u.is_admin ? '管理员' : '用户'}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${u.is_active ? 'bg-green-500' : 'bg-red-400'}`} />
                  <span className={`text-[11px] ${u.is_active ? 'text-green-600' : 'text-red-500'}`}>
                    {u.is_active ? '正常' : '已禁用'}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-400">
                  {u.created_at ? new Date(u.created_at).toLocaleDateString('zh-CN') : '-'}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => onViewDocs(u.id)}
                      className="px-2.5 py-1 rounded text-[10px] font-medium bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                      title={`查看 ${u.name} 的所有文档`}
                    >
                      文档
                    </button>
                    <button
                      onClick={() => onToggle(u.id, !u.is_active)}
                      className={`px-2.5 py-1 rounded text-[10px] font-medium transition-colors ${
                        u.is_active
                          ? 'bg-amber-50 text-amber-600 hover:bg-amber-100 border border-amber-200'
                          : 'bg-green-50 text-green-600 hover:bg-green-100 border border-green-200'
                      }`}
                    >
                      {u.is_active ? '禁用' : '启用'}
                    </button>
                    <button
                      onClick={() => onDelete(u.id, u.name)}
                      className="px-2.5 py-1 rounded text-[10px] font-medium bg-red-50 text-red-500 hover:bg-red-100 border border-red-200 transition-colors"
                    >
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {users.length === 0 && (
        <p className="text-center text-slate-400 py-12 text-sm">暂无用户数据</p>
      )}
    </div>
  );
}

/* ===== 文档管理页 ===== */
function DocumentsTab({
  documents,
  users,
  filterUserId,
  onFilterChange,
  onDelete,
}: {
  documents: AdminDocument[];
  users: AdminUser[];
  filterUserId: string;
  onFilterChange: (uid: string) => void;
  onDelete: (id: string, title: string) => void;
}) {
  const [previewDoc, setPreviewDoc] = useState<DocumentContent | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === filterUserId),
    [users, filterUserId],
  );

  const handlePreview = async (docId: string) => {
    setPreviewLoading(true);
    try {
      const c = await apiCall(`/api/v1/admin/documents/${docId}/content`);
      setPreviewDoc(c);
    } catch { /* handled */ }
    finally { setPreviewLoading(false); }
  };

  return (
    <div className="space-y-3">
      {/* 筛选栏 */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <select
            value={filterUserId}
            onChange={(e) => onFilterChange(e.target.value)}
            className="appearance-none pl-8 pr-8 py-2 border border-slate-200 rounded-lg text-xs bg-white focus:border-indigo-400 outline-none cursor-pointer"
          >
            <option value="">📂 所有用户</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.email})
              </option>
            ))}
          </select>
          <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        {selectedUser && (
          <span className="flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-[11px] font-medium border border-indigo-100">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
            {selectedUser.name}
            <button onClick={() => onFilterChange('')} className="ml-1 text-indigo-400 hover:text-red-500">&times;</button>
          </span>
        )}
        <span className="ml-auto text-[11px] text-slate-400">
          共 {documents.length} 个文档
        </span>
      </div>

      {/* 文档表格 */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 font-semibold text-slate-600 w-[30%]">标题</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 w-[22%]">所属用户</th>
                <th className="text-center px-4 py-3 font-semibold text-slate-600 w-[10%]">类型</th>
                <th className="text-left px-4 py-3 font-semibold text-slate-600 w-[18%]">创建时间</th>
                <th className="text-right px-4 py-3 font-semibold text-slate-600 w-[20%]">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-medium text-slate-800 truncate max-w-[200px] inline-block">{d.title || '未命名'}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-slate-600">{d.created_by_name || '-'}</span>
                    {d.created_by_email && <span className="text-slate-400 ml-1 text-[10px]">({d.created_by_email})</span>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-slate-400">{d.is_folder ? '📁 文件夹' : '📄 文档'}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {d.created_at ? new Date(d.created_at).toLocaleDateString('zh-CN') : '-'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handlePreview(d.id)}
                        className="px-2.5 py-1 rounded text-[10px] font-medium bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200 transition-colors"
                      >
                        👁 预览
                      </button>
                      <button
                        onClick={() => onDelete(d.id, d.title)}
                        className="px-2.5 py-1 rounded text-[10px] font-medium bg-red-50 text-red-500 hover:bg-red-100 border border-red-200 transition-colors"
                      >
                        删除
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {documents.length === 0 && (
          <p className="text-center text-slate-400 py-12 text-sm">
            {filterUserId ? '该用户暂无文档' : '暂无文档数据'}
          </p>
        )}
      </div>

      {/* ===== 预览模态框 ===== */}
      {previewLoading && (
        <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-start justify-center pt-[8vh] overflow-y-auto"
          onClick={(e) => { if (e.target === e.currentTarget) setPreviewDoc(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl mx-4 max-h-[85vh] flex flex-col animate-scale-in"
            onClick={(e) => e.stopPropagation()}>
            {/* 模态框头部 */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between flex-shrink-0">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-lg">📄</span>
                  <h2 className="text-base font-bold text-slate-900">{previewDoc.title || '未命名'}</h2>
                </div>
                <p className="text-[11px] text-slate-400 space-x-3">
                  <span>所属用户：{previewDoc.created_by_name} ({previewDoc.created_by_email})</span>
                  <span>·</span>
                  <span>创建时间：{previewDoc.created_at ? new Date(previewDoc.created_at).toLocaleString('zh-CN') : '-'}</span>
                  <span>·</span>
                  <span>{previewDoc.blocks.length} 个 Block</span>
                </p>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="text-slate-300 hover:text-slate-600 p-1 rounded hover:bg-slate-50 flex-shrink-0 transition-colors"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* 模态框内容 — Block 列表 */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
              {previewDoc.blocks.map((b, idx) => (
                <div key={b.id || idx} className={
                  b.block_type.startsWith('heading')
                    ? 'font-semibold text-slate-900'
                    : 'text-sm text-slate-700 leading-relaxed'
                }>
                  <BlockPreview block={b} />
                </div>
              ))}
              {previewDoc.blocks.length === 0 && (
                <p className="text-center text-slate-400 py-8 text-sm">该文档暂无内容</p>
              )}
            </div>

            {/* 底部 */}
            <div className="px-6 py-3 border-t border-slate-100 flex justify-end flex-shrink-0">
              <button
                onClick={() => setPreviewDoc(null)}
                className="px-5 py-2 border border-slate-200 rounded-lg text-xs text-slate-600 hover:bg-slate-50 transition-colors font-medium"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ===== Block 内容预览（只读渲染） ===== */
function BlockPreview({ block }: { block: BlockContent }) {
  const { block_type, content } = block;
  const text = (content.text as string) || (content.caption as string) || '';

  switch (block_type) {
    case 'heading1':
      return <h1 className="text-xl font-bold mb-2 pb-1 border-b border-slate-200">{text}</h1>;
    case 'heading2':
      return <h2 className="text-lg font-semibold mb-1.5">{text}</h2>;
    case 'heading3':
      return <h3 className="text-base font-semibold mb-1 text-slate-800">{text}</h3>;
    case 'code':
      return (
        <pre className="bg-slate-900 text-green-400 rounded-lg px-4 py-3 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
          {text}
        </pre>
      );
    case 'quote':
      return (
        <blockquote className="border-l-3 border-indigo-400 pl-4 italic text-slate-500">
          {text}
        </blockquote>
      );
    case 'todo':
      return (
        <div className="flex items-start gap-2">
          <span className={`mt-0.5 text-sm ${content.checked ? 'text-green-500' : 'text-slate-300'}`}>
            {content.checked ? '☑' : '☐'}
          </span>
          <span className={content.checked ? 'line-through text-slate-400' : ''}>{text}</span>
        </div>
      );
    case 'equation':
      return (
        <div className="bg-slate-50 rounded-lg px-4 py-2.5 font-mono text-xs text-indigo-700 overflow-x-auto">
          {content.latex as string || text}
        </div>
      );
    case 'image':
      return (
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>🖼</span>
          <span className="underline truncate">{(content.url as string) || text || '(图片)'}</span>
        </div>
      );
    default:
      return <p className="whitespace-pre-wrap break-words">{text}</p>;
  }
}
