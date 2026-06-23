import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { workspacesApi, type Workspace } from '../api/workspaces';
import { documentsApi, type Document } from '../api/documents';
import ConfirmDialog from '../components/ConfirmDialog';

/* ===== 小型 SVG 图标 ===== */
function IconChevron({ open }: { open: boolean }) {
  return (
    <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
      viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
    </svg>
  );
}
function IconFolder({ open }: { open: boolean }) {
  return (
    <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      {open
        ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
        : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      }
    </svg>
  );
}
function IconDoc() {
  return (
    <svg className="w-4 h-4 flex-shrink-0 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}
function IconDots() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
    </svg>
  );
}

/* ===== 树节点类型 ===== */
interface TreeNode {
  id: string;
  name: string;
  type: 'folder' | 'document';
  children?: TreeNode[];
}

function buildDocTree(docs: Document[]): TreeNode[] {
  const folders = docs.filter(d => d.is_folder);
  const files = docs.filter(d => !d.is_folder);

  // 递归：从给定 parent_id 构建子树（支持嵌套文件夹）
  function buildChildren(parentId: string | null): TreeNode[] {
    const result: TreeNode[] = [];
    // 先处理子文件夹
    for (const f of folders.filter(d => d.parent_id === parentId)) {
      result.push({
        id: f.id,
        name: f.title,
        type: 'folder' as const,
        children: buildChildren(f.id),
      });
    }
    // 再处理子文档
    for (const d of files.filter(d => d.parent_id === parentId)) {
      result.push({ id: d.id, name: d.title, type: 'document' as const });
    }
    return result;
  }

  return buildChildren(null);
}

export default function WorkspacePage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const navigate = useNavigate();

  const [ws, setWs] = useState<Workspace | null>(null);
  const [docs, setDocs] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // 内联创建
  const [inline, setInline] = useState<{ parentId?: string; mode: 'doc' | 'folder' } | null>(null);
  const [inlineTitle, setInlineTitle] = useState('');

  // 菜单
  const [menuId, setMenuId] = useState<string | null>(null);

  // 删除确认
  const [deleteTarget, setDeleteTarget] = useState<Document | null>(null);

  // 重命名
  const [renameTarget, setRenameTarget] = useState<Document | null>(null);
  const [renameTitle, setRenameTitle] = useState('');

  const load = useCallback(async () => {
    if (!workspaceId) return;
    setLoading(true);
    try {
      const [w, d] = await Promise.all([
        workspacesApi.list().then(r => r.data.find(w => w.id === workspaceId)),
        documentsApi.list(workspaceId),
      ]);
      if (!w) { toast.error('工作区不存在'); navigate('/dashboard', { replace: true }); return; }
      setWs(w);
      document.title = w.name + ' - AI 文档协作平台';
      setDocs(d.data);
    } catch { toast.error('加载工作区失败'); }
    finally { setLoading(false); }
  }, [workspaceId, navigate]);

  useEffect(() => { load(); }, [load]);

  const toggle = (id: string) => setExpandedIds(prev => {
    const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n;
  });

  // 创建
  const createDoc = async () => {
    if (!inline || !inlineTitle.trim() || !workspaceId) return;
    try {
      await documentsApi.create({
        title: inlineTitle.trim(), workspace_id: workspaceId,
        parent_id: inline.parentId, is_folder: inline.mode === 'folder',
      });
      toast.success(inline.mode === 'doc' ? '文档已创建' : '文件夹已创建');
      load();
    } catch { toast.error('创建失败'); }
    setInline(null); setInlineTitle('');
  };

  // 删除
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await documentsApi.delete(deleteTarget.id);
      toast.success('已删除');
      load();
    } catch { toast.error('删除失败'); }
    setDeleteTarget(null);
  };

  // 重命名
  const saveRename = async () => {
    if (!renameTarget || !renameTitle.trim()) return;
    try {
      await documentsApi.update(renameTarget.id, { title: renameTitle.trim() });
      toast.success('已重命名');
      load();
    } catch { toast.error('重命名失败'); }
    setRenameTarget(null);
  };

  // 全局点击关闭菜单
  useEffect(() => {
    if (!menuId) return;
    const h = () => setMenuId(null);
    document.addEventListener('click', h, { once: true });
    return () => document.removeEventListener('click', h);
  }, [menuId]);

  // ===== 渲染树节点 =====
  const renderNode = (node: TreeNode, depth = 0) => {
    const expanded = expandedIds.has(node.id);
    const hasKids = node.children && node.children.length > 0;

    return (
      <div key={node.id}>
        <div className="flex items-center group hover:bg-slate-50 rounded-md transition-colors"
          style={{ paddingLeft: `${depth * 20}px` }}>
          {/* 展开/折叠 */}
          <button onClick={() => toggle(node.id)}
            className={`p-1 ${hasKids ? 'text-slate-400' : 'text-transparent'}`}>
            <IconChevron open={expanded} />
          </button>

          {/* 名称 */}
          {node.type === 'document' ? (
            <button onClick={() => navigate(`/editor/${node.id}`)}
              className="flex-1 text-left px-2 py-1.5 text-[13px] text-slate-600 hover:text-indigo-700 flex items-center gap-1.5 text-sm">
              <IconDoc />
              <span className="truncate">{node.name}</span>
            </button>
          ) : (
            <button onClick={() => toggle(node.id)}
              className="flex-1 text-left px-2 py-1.5 text-[13px] font-medium text-slate-700 flex items-center gap-1.5 text-sm">
              <IconFolder open={expanded} />
              <span className="truncate">{node.name}</span>
              {hasKids && !expanded && (
                <span className="text-[10px] text-slate-400 ml-1">({node.children!.length})</span>
              )}
            </button>
          )}

          {/* ⋮ 菜单 */}
          <div className="relative">
            <button
              onClick={(e) => { e.stopPropagation(); setMenuId(menuId === node.id ? null : node.id); }}
              className="opacity-0 group-hover:opacity-100 p-1 text-slate-300 hover:text-slate-600 rounded transition-all"
              title="更多操作"
            >
              <IconDots />
            </button>

            {menuId === node.id && (
              <div className="absolute left-0 top-full mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-lg py-1 w-28 animate-scale-in text-xs">
                <button onClick={(e) => {
                  e.stopPropagation();
                  const doc = docs.find(d => d.id === node.id);
                  if (doc) { setRenameTarget(doc); setRenameTitle(doc.title); }
                  setMenuId(null);
                }} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-600">
                  重命名
                </button>
                {node.type === 'folder' && (
                  <>
                    <button onClick={(e) => {
                      e.stopPropagation(); setMenuId(null);
                      setInline({ parentId: node.id, mode: 'doc' });
                    }} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-600">
                      新建文档
                    </button>
                    <button onClick={(e) => {
                      e.stopPropagation(); setMenuId(null);
                      setInline({ parentId: node.id, mode: 'folder' });
                    }} className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-slate-600">
                      新建文件夹
                    </button>
                  </>
                )}
                <div className="border-t border-slate-100 my-0.5" />
                <button onClick={(e) => {
                  e.stopPropagation();
                  const doc = docs.find(d => d.id === node.id);
                  if (doc) setDeleteTarget(doc);
                  setMenuId(null);
                }} className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-500">
                  删除
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 内联创建 — 仅在文件夹内联或右键菜单触发时显示 */}
        {inline && node.type === 'folder' && inline.parentId === node.id && (
          <div className="flex items-center gap-1 mt-0.5 animate-fade-in" style={{ paddingLeft: `${(depth + 1) * 20}px`, paddingRight: '8px' }}>
            <input value={inlineTitle} onChange={e => setInlineTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') createDoc(); if (e.key === 'Escape') setInline(null); }}
              placeholder={inline.mode === 'doc' ? '文档标题…' : '文件夹名称…'}
              className="flex-1 px-2 py-1 border border-indigo-300 rounded text-xs focus:border-indigo-500 outline-none bg-white" autoFocus />
            <button onClick={createDoc}
              className="px-2 py-1 bg-indigo-600 text-white rounded text-[10px] font-semibold hover:bg-indigo-700">
              创建
            </button>
          </div>
        )}

        {/* 重命名输入框 */}
        {renameTarget && renameTarget.id === node.id && (
          <div className="flex items-center gap-1 mt-0.5 animate-fade-in" style={{ paddingLeft: `${(depth) * 20 + 28}px`, paddingRight: '8px' }}>
            <input value={renameTitle} onChange={e => setRenameTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') saveRename(); if (e.key === 'Escape') setRenameTarget(null); }}
              className="flex-1 px-2 py-1 border border-indigo-300 rounded text-xs focus:border-indigo-500 outline-none bg-white" autoFocus />
            <button onClick={saveRename}
              className="px-2 py-1 bg-indigo-600 text-white rounded text-[10px] font-semibold hover:bg-indigo-700">保存</button>
          </div>
        )}

        {/* 子节点 */}
        {expanded && hasKids && (
          <div className="animate-fade-in">
            {node.children!.map(child => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const tree = buildDocTree(docs);

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      {/* ===== 顶部导航 ===== */}
      <header className="bg-white border-b border-slate-200 flex-shrink-0 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/dashboard')}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            title="返回主界面">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl">📁</span>
              <h1 className="text-base font-bold text-slate-900">{ws?.name || '加载中...'}</h1>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">{docs.length} 个文档</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setInline({ mode: 'folder' })}
            className="px-3 py-1.5 text-[11px] font-medium text-slate-500 hover:text-slate-700 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors flex items-center gap-1"
          >
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            新建文件夹
          </button>
          <button
            onClick={() => setInline({ mode: 'doc' })}
            className="px-3 py-1.5 text-[11px] font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors shadow-sm flex items-center gap-1"
          >
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14m-7-7h14" />
            </svg>
            新建文档
          </button>
        </div>
      </header>

      {/* ===== 内联创建（根级） ===== */}
      {inline && !inline.parentId && (
        <div className="bg-indigo-50/50 border-b border-indigo-100 px-6 py-3 flex items-center gap-2 animate-fade-in">
          <span className="text-[11px] font-medium text-indigo-600 whitespace-nowrap">
            {inline.mode === 'doc' ? '新建文档' : '新建文件夹'}
          </span>
          <input value={inlineTitle} onChange={e => setInlineTitle(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') createDoc(); if (e.key === 'Escape') setInline(null); }}
            placeholder={inline.mode === 'doc' ? '输入文档标题...' : '输入文件夹名称...'}
            className="flex-1 px-3 py-1.5 border border-indigo-200 rounded-lg text-xs focus:border-indigo-500 outline-none bg-white" autoFocus />
          <button onClick={createDoc}
            className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-[10px] font-semibold hover:bg-indigo-700">
            创建
          </button>
          <button onClick={() => setInline(null)}
            className="px-3 py-1.5 text-[10px] text-slate-500 hover:text-slate-700">
            取消
          </button>
        </div>
      )}

      {/* ===== 主体：文档树 ===== */}
      <main className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : tree.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="text-5xl mb-4">📂</div>
            <h2 className="text-sm font-semibold text-slate-700 mb-1">空工作区</h2>
            <p className="text-xs text-slate-400 mb-6 max-w-xs">
              点击右上角「新建文档」或「新建文件夹」开始创作
            </p>
            <button
              onClick={() => setInline({ mode: 'doc' })}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 transition-colors shadow-sm"
            >
              + 创建第一个文档
            </button>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto py-6 px-4">
            {tree.map(node => renderNode(node))}
          </div>
        )}
      </main>

      {/* 删除确认 */}
      {deleteTarget && (
        <ConfirmDialog
          message={`确认要删除${deleteTarget.is_folder ? '文件夹' : '文档'}"${deleteTarget.title}"吗？该操作不可撤销。`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
