import { useSearchParams } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from '../store/auth';
import DocumentTree from '../components/DocumentTree';
import EmptyState, { EmptyIcon } from '../components/EmptyState';
import SearchBar from '../components/SearchBar';

export default function Dashboard() {
  const [searchParams] = useSearchParams();
  const highlightDocId = searchParams.get('highlight');
  const logout = useAuthStore((s) => s.logout);
  const isAdmin = useAuthStore((s) => s.isAdmin);

  useEffect(() => { document.title = 'AI 文档协作平台'; }, []);

  return (
    <div className="h-screen flex overflow-hidden bg-slate-50">
      {/* ===== 左侧导航：文档树 ===== */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col flex-shrink-0">
        {/* Logo + 搜索栏 */}
        <div className="px-4 py-3.5 border-b border-slate-100 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <svg className="w-6 h-6 text-indigo-600 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
            <div className="min-w-0">
              <span className="text-sm font-bold text-slate-900">文档协作</span>
              <p className="text-[10px] text-slate-400 leading-tight">浏览全部文档</p>
            </div>
          </div>
          <SearchBar />
        </div>

        {/* DocumentTree 占用剩余空间 */}
        <div className="flex-1 overflow-hidden">
          <DocumentTree highlightDocId={highlightDocId} />
        </div>

        {/* 底部操作 */}
        <div className="p-3 border-t border-slate-100 space-y-1.5">
          {/* 新建文档 — 新标签页打开独立创建页面 */}
          <button
            onClick={() => window.open('/new?mode=document', '_blank', 'noopener,noreferrer')}
            className="w-full py-1.5 text-xs text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 font-medium"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14m-7-7h14" />
            </svg>
            新建文档
          </button>

          {/* 新建工作区 — 新标签页打开独立创建页面 */}
          <button
            onClick={() => window.open('/new?mode=workspace', '_blank', 'noopener,noreferrer')}
            className="w-full py-1.5 text-xs text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 font-medium"
          >
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
            新建工作区
          </button>

          {/* 管理后台 — 仅管理员可见，新标签页打开 */}
          {isAdmin && (
            <button
              onClick={() => window.open('/admin', '_blank', 'noopener,noreferrer')}
              className="w-full py-1.5 text-xs text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 font-medium"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              管理后台
            </button>
          )}

          <button onClick={logout}
            className="w-full py-1.5 text-xs text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors flex items-center justify-center gap-1.5 font-medium">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            退出登录
          </button>
        </div>
      </aside>

      {/* ===== 右侧主区域 ===== */}
      <main className="flex-1 flex items-center justify-center relative bg-gradient-to-br from-slate-50 to-white">
        <EmptyState
          icon={<EmptyIcon variant="workspace" />}
          title="AI 文档协作平台"
          description="从左侧树形导航选择一个文档开始编辑，或点击下方按钮新建工作区/文档。支持文件夹层级管理和拖拽排序。"
        />
      </main>
    </div>
  );
}
