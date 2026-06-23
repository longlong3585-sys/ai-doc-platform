import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { workspacesApi, type Workspace } from '../api/workspaces';
import { documentsApi, type Document } from '../api/documents';
import ConfirmDialog from './ConfirmDialog';

/* ===== SVG 图标 ===== */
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
function IconWs() {
  return (
    <svg className="w-4 h-4 flex-shrink-0 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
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

/* ===== 类型 ===== */
interface TreeNode {
  id: string; name: string;
  type: 'workspace' | 'folder' | 'document';
  children?: TreeNode[];
}

type DeleteTarget =
  | { kind: 'workspace'; id: string; name: string }
  | { kind: 'doc'; id: string; wsId: string; name: string; isFolder: boolean };

function buildTree(workspaces: Workspace[], docsMap: Record<string, Document[]>): TreeNode[] {
  return workspaces.map(ws => {
    const docs = docsMap[ws.id] || [];
    const folders = docs.filter(d => d.is_folder);
    const files = docs.filter(d => !d.is_folder);

    // 递归：从给定 parent_id 构建子树（支持嵌套文件夹）
    function buildChildren(parentId: string | null): TreeNode[] {
      const result: TreeNode[] = [];
      for (const f of folders.filter(d => d.parent_id === parentId)) {
        result.push({
          id: f.id, name: f.title, type: 'folder' as const,
          children: buildChildren(f.id),
        });
      }
      for (const d of files.filter(d => d.parent_id === parentId)) {
        result.push({ id: d.id, name: d.title, type: 'document' as const });
      }
      return result;
    }

    return {
      id: ws.id, name: ws.name, type: 'workspace',
      children: buildChildren(null),
    };
  });
}

function reloadWorkspaceDocs(workspaceId: string, setDocsMap: React.Dispatch<React.SetStateAction<Record<string, Document[]>>>) {
  documentsApi.list(workspaceId).then(r => setDocsMap(prev => ({ ...prev, [workspaceId]: r.data }))).catch(() => {});
}

export default function DocumentTree({ highlightDocId }: { highlightDocId?: string | null }) {
  const navigate = useNavigate();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [docsMap, setDocsMap] = useState<Record<string, Document[]>>({});
  const [loading, setLoading] = useState(true);
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [newWsName, setNewWsName] = useState('');

  // 内联创建
  const [inlineCreate, setInlineCreate] = useState<{ workspaceId: string; parentId?: string; mode: 'doc' | 'folder' } | null>(null);
  const [inlineTitle, setInlineTitle] = useState('');

  // ⋮ 菜单 target
  const [menuNodeId, setMenuNodeId] = useState<string | null>(null);

  // 删除确认
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteTarget | null>(null);

  // 加载数据
  useEffect(() => {
    workspacesApi.list()
      .then(async r => {
        setWorkspaces(r.data);
        const map: Record<string, Document[]> = {};
        await Promise.all(r.data.map(async ws => {
          try { map[ws.id] = (await documentsApi.list(ws.id)).data; } catch { map[ws.id] = []; }
        }));
        setDocsMap(map);
      })
      .catch(() => toast.error('加载工作区失败'))
      .finally(() => setLoading(false));
  }, []);

  const toggleNode = (nodeId: string) => setExpandedNodes(prev => {
    const n = new Set(prev); n.has(nodeId) ? n.delete(nodeId) : n.add(nodeId); return n;
  });
  const isExpanded = (id: string) => expandedNodes.has(id);

  // ---- 创建 ----
  const createWorkspace = async () => {
    if (!newWsName.trim()) return;
    try {
      const r = await workspacesApi.create(newWsName);
      setWorkspaces(p => [...p, r.data]);
      setDocsMap(p => ({ ...p, [r.data.id]: [] }));
      setNewWsName('');
      toast.success('工作区已创建');
    } catch { toast.error('创建工作区失败'); }
  };

  const startInlineCreate = (workspaceId: string, parentId: string | undefined, mode: 'doc' | 'folder') => {
    setMenuNodeId(null);
    setInlineCreate({ workspaceId, parentId, mode });
    setInlineTitle(mode === 'doc' ? '无标题文档' : '新文件夹');
    const targetId = parentId || workspaceId;
    setExpandedNodes(prev => new Set([...prev, targetId]));
  };

  const confirmInlineCreate = async () => {
    if (!inlineCreate || !inlineTitle.trim()) return;
    try {
      await documentsApi.create({
        title: inlineTitle.trim(), workspace_id: inlineCreate.workspaceId,
        parent_id: inlineCreate.parentId || undefined, is_folder: inlineCreate.mode === 'folder',
      });
      reloadWorkspaceDocs(inlineCreate.workspaceId, setDocsMap);
      toast.success(inlineCreate.mode === 'doc' ? '文档已创建' : '文件夹已创建');
    } catch { toast.error('创建失败'); }
    setInlineCreate(null); setInlineTitle('');
  };

  // ---- 删除 ----
  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    try {
      if (deleteConfirm.kind === 'workspace') {
        await workspacesApi.delete(deleteConfirm.id);
        setWorkspaces(p => p.filter(w => w.id !== deleteConfirm.id));
        setDocsMap(p => { const n = { ...p }; delete n[deleteConfirm.id]; return n; });
        toast.success(`${deleteConfirm.name} 已删除`);
      } else {
        await documentsApi.delete(deleteConfirm.id);
        reloadWorkspaceDocs(deleteConfirm.wsId, setDocsMap);
        toast.success(deleteConfirm.isFolder ? `${deleteConfirm.name} 文件夹已删除` : `${deleteConfirm.name} 已删除`);
      }
    } catch { toast.error('删除失败'); }
    setDeleteConfirm(null);
  };

  // ---- 反查 workspaceId ----
  const findWsId = (nodeId: string, type: string): string => {
    if (type === 'workspace') return nodeId;
    return Object.keys(docsMap).find(k => docsMap[k].some(d => d.id === nodeId)) || '';
  };

  // ---- 导航 ----
  const handleNodeClick = (node: TreeNode) => {
    if (node.type === 'document') navigate(`/editor/${node.id}`);
    else if (node.type === 'workspace') {
      // 工作区 → 新标签页打开专属页面
      window.open(`/workspace/${node.id}`, '_blank', 'noopener,noreferrer');
    }
    else toggleNode(node.id);
  };

  // ===== 渲染节点 =====
  const renderNode = (node: TreeNode, depth: number = 0) => {
    const expanded = isExpanded(node.id);
    const hasChildren = node.children && node.children.length > 0;
    const isWs = node.type === 'workspace';
    const isFolder = node.type === 'folder';
    const isDoc = node.type === 'document';

    const showInline = inlineCreate && (
      (isWs && inlineCreate.workspaceId === node.id && !inlineCreate.parentId) ||
      (isFolder && inlineCreate.parentId === node.id)
    );

    return (
      <div key={node.id}>
        <div className="group flex items-center" style={{ paddingLeft: `${8 + depth * 16}px` }}>
          {/* 名称按钮 */}
          <button onClick={() => handleNodeClick(node)}
            className={`flex-1 text-left px-2 py-1.5 rounded-md text-[13px] transition-colors flex items-center gap-1.5 ${
              isDoc
                ? highlightDocId === node.id
                  ? 'bg-indigo-50 text-indigo-700 font-medium ring-1 ring-indigo-200'
                  : 'hover:bg-slate-100 text-slate-600'
                : isWs ? 'font-semibold text-slate-800 hover:bg-slate-100'
                : 'text-slate-700 hover:bg-slate-100'
            }`}>
            <span className={`w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 ${hasChildren ? 'text-slate-400' : 'text-transparent'}`}>
              <IconChevron open={expanded} />
            </span>
            {isFolder ? <IconFolder open={expanded} /> : isWs ? <IconWs /> : <IconDoc />}
            <span className="truncate flex-1">{node.name}</span>
            {isWs && (
              <span className="text-[10px] text-indigo-300 opacity-0 group-hover:opacity-100 transition-opacity ml-0.5 flex-shrink-0" title="新标签页打开">
                ↗
              </span>
            )}
            {hasChildren && !expanded && (
              <span className="text-[10px] text-slate-400 font-medium opacity-0 group-hover:opacity-100 transition-opacity">{node.children!.length}</span>
            )}
          </button>

          {/* ===== ⋮ 菜单按钮 (所有节点) ===== */}
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setMenuNodeId(menuNodeId === node.id ? null : node.id);
              }}
              className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-300 hover:text-slate-600 hover:bg-slate-100 rounded transition-all ml-0.5"
              title="更多操作"
            >
              <IconDots />
            </button>

            {/* Popover 菜单 */}
            {menuNodeId === node.id && (
              <div className="absolute left-0 top-full mt-1 z-50 bg-white border border-slate-200 rounded-lg shadow-lg py-1 w-36 animate-scale-in">
                {/* 新建操作 (工作区/文件夹) */}
                {!isDoc && (
                  <>
                    <button onClick={(e) => { e.stopPropagation(); startInlineCreate(findWsId(node.id, node.type), isFolder ? node.id : undefined, 'doc'); }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 flex items-center gap-2">
                      <IconDoc />新建文档
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); startInlineCreate(findWsId(node.id, node.type), isFolder ? node.id : undefined, 'folder'); }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50 flex items-center gap-2">
                      <IconFolder open={false} />新建文件夹
                    </button>
                    <div className="border-t border-slate-100 my-0.5" />
                  </>
                )}

                {/* 删除操作 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isWs) setDeleteConfirm({ kind: 'workspace', id: node.id, name: node.name });
                    else setDeleteConfirm({ kind: 'doc', id: node.id, wsId: findWsId(node.id, node.type), name: node.name, isFolder });
                    setMenuNodeId(null);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-red-500 hover:bg-red-50 flex items-center gap-2">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  删除
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 内联创建输入框 */}
        {showInline && (
          <div className="flex items-center gap-1.5 mt-0.5 animate-fade-in" style={{ paddingLeft: `${8 + (depth + 1) * 16}px`, paddingRight: '8px' }}>
            <input value={inlineTitle} onChange={e => setInlineTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') confirmInlineCreate(); if (e.key === 'Escape') { setInlineCreate(null); } }}
              onBlur={() => { if (!inlineTitle.trim()) { setInlineCreate(null); } }}
              placeholder={inlineCreate!.mode === 'doc' ? '文档标题…' : '文件夹名称…'}
              className="flex-1 px-2 py-1 border border-indigo-300 rounded text-xs focus:border-indigo-500 outline-none bg-white" autoFocus />
            <button onClick={confirmInlineCreate}
              className="px-2 py-1 bg-indigo-600 text-white rounded text-[10px] font-semibold hover:bg-indigo-700 transition-colors">创建</button>
          </div>
        )}

        {/* 子节点 */}
        {expanded && hasChildren && (
          <div className="animate-fade-in">{node.children!.map(child => renderNode(child, depth + 1))}</div>
        )}
      </div>
    );
  };

  // 全局点击关闭 menu
  useEffect(() => {
    if (!menuNodeId) return;
    const h = () => setMenuNodeId(null);
    document.addEventListener('click', h, { once: true });
    return () => document.removeEventListener('click', h);
  }, [menuNodeId]);

  // 自动展开到高亮文档的路径
  useEffect(() => {
    if (!highlightDocId || !Object.keys(docsMap).length) return;
    let foundWsId = '';
    const ancestorIds: string[] = [];
    for (const [wsId, docs] of Object.entries(docsMap)) {
      const doc = docs.find(d => d.id === highlightDocId);
      if (doc) {
        foundWsId = wsId;
        let pid = doc.parent_id;
        while (pid) {
          const parent = docs.find(d => d.id === pid);
          if (!parent) break;
          ancestorIds.unshift(parent.id);
          pid = parent.parent_id;
        }
        break;
      }
    }
    if (foundWsId) {
      ancestorIds.unshift(foundWsId);
      setExpandedNodes(prev => new Set([...prev, ...ancestorIds]));
    }
  }, [highlightDocId, docsMap]);

  // 确认信息
  const confirmMsg = deleteConfirm
    ? (deleteConfirm.kind === 'workspace'
      ? `确认要删除工作区"${deleteConfirm.name}"吗？该操作不可撤销。`
      : `确认要删除${deleteConfirm.isFolder ? '文件夹' : '文档'}"${deleteConfirm.name}"吗？该操作不可撤销。`)
    : '';

  return (
    <div className="flex flex-col h-full">
      {/* 新建工作区 */}
      <div className="px-3 py-3 border-b border-slate-100">
        <div className="flex gap-1.5">
          <input value={newWsName} onChange={e => setNewWsName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && createWorkspace()}
            placeholder="新建工作区..."
            className="flex-1 px-3 py-1.5 border border-slate-200 rounded-md text-xs focus:border-indigo-500 outline-none transition-colors placeholder:text-slate-400" />
          <button onClick={createWorkspace}
            className="px-2.5 py-1.5 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 text-xs font-semibold transition-colors shadow-sm">+</button>
        </div>
      </div>

      {/* 树形列表 */}
      <div className="flex-1 overflow-y-auto px-2 py-2">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-5 h-5 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : (() => {
          // tree is built from workspaces/docsMap
          const tree = buildTree(workspaces, docsMap);
          return tree.length === 0 ? (
            <div className="text-center py-12 px-3">
              <p className="text-xs text-slate-400 mb-1">还没有工作区</p>
              <p className="text-[10px] text-slate-300">在上方输入名称创建</p>
            </div>
          ) : tree.map(node => renderNode(node));
        })()}
      </div>

      {/* 删除确认框 */}
      {deleteConfirm && (
        <ConfirmDialog message={confirmMsg} onConfirm={confirmDelete} onCancel={() => setDeleteConfirm(null)} />
      )}
    </div>
  );
}
