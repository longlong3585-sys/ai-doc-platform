import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { workspacesApi, type Workspace } from '../api/workspaces';
import { documentsApi } from '../api/documents';

type Mode = 'workspace' | 'document';

export default function NewItemPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const mode: Mode = (searchParams.get('mode') as Mode) || 'document';

  // workspace creation
  const [wsName, setWsName] = useState('');

  // document creation
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWsId, setSelectedWsId] = useState('');
  const [docTitle, setDocTitle] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (mode === 'document') {
      workspacesApi.list()
        .then(r => {
          setWorkspaces(r.data);
          if (r.data.length > 0) setSelectedWsId(r.data[0].id);
        })
        .catch(() => toast.error('加载工作区失败'));
    }
  }, [mode]);

  const createWorkspace = async () => {
    if (!wsName.trim()) return;
    setSubmitting(true);
    try {
      const r = await workspacesApi.create(wsName.trim());
      toast.success(`工作区「${r.data.name}」已创建，正在打开工作区...`);
      setWsName('');
      setTimeout(() => navigate(`/workspace/${r.data.id}`, { replace: true }), 600);
    } catch { toast.error('创建工作区失败'); }
    finally { setSubmitting(false); }
  };

  const createDocument = async () => {
    if (!docTitle.trim() || !selectedWsId) return;
    setSubmitting(true);
    try {
      const r = await documentsApi.create({
        title: docTitle.trim(),
        workspace_id: selectedWsId,
        is_folder: false,
      });
      toast.success('文档已创建，正在打开编辑器...');
      // 跳转到编辑器
      setTimeout(() => navigate(`/editor/${r.data.id}`, { replace: true }), 400);
    } catch { toast.error('创建文档失败'); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-md mx-4 p-8 animate-scale-in">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 mb-4 text-2xl">
            {mode === 'workspace' ? '📁' : '📄'}
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            {mode === 'workspace' ? '新建工作区' : '新建文档'}
          </h1>
          <p className="text-xs text-slate-400 mt-1.5">
            {mode === 'workspace'
              ? '创建一个新的工作区，用于组织相关文档'
              : '在当前工作区下创建新文档'}
          </p>
        </div>

        {/* Workspace form */}
        {mode === 'workspace' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">工作区名称</label>
              <input
                value={wsName}
                onChange={e => setWsName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createWorkspace(); }}
                placeholder="例如：产品需求、技术文档..."
                autoFocus
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors placeholder:text-slate-400"
              />
            </div>
            <button
              onClick={createWorkspace}
              disabled={submitting || !wsName.trim()}
              className="w-full py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md"
            >
              {submitting ? '创建中...' : '创建工作区'}
            </button>
          </div>
        )}

        {/* Document form */}
        {mode === 'document' && (
          <div className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">所属工作区</label>
              <select
                value={selectedWsId}
                onChange={e => setSelectedWsId(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm bg-white focus:border-indigo-500 outline-none cursor-pointer appearance-none"
              >
                {workspaces.map(ws => (
                  <option key={ws.id} value={ws.id}>{ws.name}</option>
                ))}
              </select>
              {workspaces.length === 0 && (
                <p className="text-[10px] text-amber-600 mt-1">
                  尚无工作区，请先创建
                </p>
              )}
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1.5">文档标题</label>
              <input
                value={docTitle}
                onChange={e => setDocTitle(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createDocument(); }}
                placeholder="输入文档标题..."
                autoFocus
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:border-indigo-500 outline-none transition-colors placeholder:text-slate-400"
              />
            </div>
            <button
              onClick={createDocument}
              disabled={submitting || !docTitle.trim() || !selectedWsId}
              className="w-full py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-sm hover:shadow-md"
            >
              {submitting ? '创建中...' : '创建文档'}
            </button>
          </div>
        )}

        {/* Switch mode */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-400">
          <button
            onClick={() => navigate(`/new?mode=${mode === 'workspace' ? 'document' : 'workspace'}`, { replace: true })}
            className="text-indigo-500 hover:text-indigo-700 font-medium transition-colors"
          >
            {mode === 'workspace' ? '← 改为新建文档' : '← 改为新建工作区'}
          </button>
          <span>·</span>
          <button
            onClick={() => navigate('/dashboard', { replace: true })}
            className="hover:text-slate-600 transition-colors"
          >
            返回主页
          </button>
        </div>
      </div>
    </div>
  );
}
