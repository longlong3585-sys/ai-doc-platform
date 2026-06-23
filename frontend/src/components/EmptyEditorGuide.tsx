interface EmptyEditorGuideProps {
  onQuickCreate: () => void;
}

export default function EmptyEditorGuide({ onQuickCreate }: EmptyEditorGuideProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 animate-scale-in">
      {/* 图标 */}
      <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-indigo-50 mb-6 shadow-sm">
        <svg className="w-10 h-10 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      </div>

      {/* 标题 */}
      <h2 className="text-xl font-bold text-slate-800 mb-3">开始写作吧</h2>

      {/* 引导步骤 */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 w-full max-w-sm mb-6">
        <ul className="space-y-3 text-[13px] text-slate-500">
          <li className="flex items-start gap-2.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-[11px] font-bold flex-shrink-0 mt-px">1</span>
            <span>点击下方输入框，直接开始打字</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-[11px] font-bold flex-shrink-0 mt-px">2</span>
            <span>按 <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-[11px] font-mono text-slate-600">/</kbd> 快速切换 Block 类型</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-100 text-indigo-600 text-[11px] font-bold flex-shrink-0 mt-px">3</span>
            <span>按 <kbd className="px-1.5 py-0.5 bg-slate-100 rounded text-[11px] font-mono text-slate-600">Enter</kbd> 添加新 Block</span>
          </li>
        </ul>
      </div>

      {/* 快速创建按钮 */}
      <button
        onClick={onQuickCreate}
        className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 text-sm font-semibold transition-colors shadow-sm hover:shadow-md flex items-center gap-2"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14m-7-7h14" />
        </svg>
        快速创建第一个 Block
      </button>
    </div>
  );
}
