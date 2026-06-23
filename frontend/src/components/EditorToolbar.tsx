import { type Document } from '../api/documents';

interface EditorToolbarProps {
  doc: Document | null;
  blockCount: number;
  onBack: () => void;
  onShare: () => void;
  onAIChat?: () => void;
  aiPanelOpen?: boolean;
}

export default function EditorToolbar({ doc, blockCount, onBack, onShare, onAIChat, aiPanelOpen }: EditorToolbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 flex-shrink-0">
      <div className="px-6 py-2.5 flex items-center justify-between">
        {/* 左侧：返回 + 标题 */}
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={onBack}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors flex-shrink-0" title="返回 Dashboard">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-slate-900 truncate">{doc?.title || '未命名文档'}</h1>
            <p className="text-[10px] text-slate-400">
              {blockCount === 0 ? '新文档' : `${blockCount} 个 Block`}
            </p>
          </div>
        </div>

        {/* 右侧按钮组 */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {onAIChat && (
            <button onClick={onAIChat}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all shadow-sm ${
                aiPanelOpen
                  ? 'bg-indigo-600 text-white shadow-indigo-200 hover:bg-indigo-700'
                  : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:from-indigo-600 hover:to-purple-700 hover:shadow-md'
              }`}>
              <svg className="w-[14px] h-[14px]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              {aiPanelOpen ? 'AI 助手 · 已开启' : 'AI 助手'}
            </button>
          )}
          <button onClick={onShare}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-50 text-indigo-600 rounded-lg hover:bg-indigo-100 text-xs font-semibold transition-colors border border-indigo-200/60">
            <svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            分享
          </button>
        </div>
      </div>
    </header>
  );
}
