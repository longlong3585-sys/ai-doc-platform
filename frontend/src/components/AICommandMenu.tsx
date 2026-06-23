/** Block 顶部 /ai 命令菜单 */
interface AICommandMenuProps {
  onSelect: (action: 'continue' | 'rewrite' | 'translate') => void;
  onClose: () => void;
}

const ACTIONS = [
  { id: 'continue' as const, label: 'AI 续写', desc: '根据上下文续写下文', icon: '✍️' },
  { id: 'rewrite' as const, label: 'AI 改写', desc: '润色/精简/扩写选中文字', icon: '✨' },
  { id: 'translate' as const, label: 'AI 翻译', desc: '翻译选中文字', icon: '🌐' },
];

export default function AICommandMenu({ onSelect, onClose }: AICommandMenuProps) {
  return (
    <div className="absolute left-0 top-full mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-xl w-52 overflow-hidden animate-scale-in">
      <div className="px-3 py-2 border-b border-slate-100">
        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">AI 写作助手</span>
      </div>
      <div className="py-1">
        {ACTIONS.map((a) => (
          <button
            key={a.id}
            onClick={() => onSelect(a.id)}
            className="w-full text-left px-3 py-2 text-xs hover:bg-indigo-50 transition-colors flex items-center gap-2.5 group"
          >
            <span className="text-base">{a.icon}</span>
            <div>
              <span className="font-medium text-slate-700 group-hover:text-indigo-700">{a.label}</span>
              <span className="block text-[10px] text-slate-400">{a.desc}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
