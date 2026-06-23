import { useState } from 'react';

interface AIToolbarProps {
  /** 重写动作 */
  onRewrite: (style: string) => void;
  /** 翻译动作 */
  onTranslate: (lang: string) => void;
  onClose: () => void;
}

const REWRITE_STYLES = [
  { id: '润色', label: '润色', icon: '✨' },
  { id: '精简', label: '精简', icon: '📝' },
  { id: '扩写', label: '扩写', icon: '📖' },
  { id: '正式', label: '更正式', icon: '🏛' },
  { id: '口语化', label: '更口语', icon: '💬' },
];

const LANGUAGES = [
  { id: '中文', label: '中文' },
  { id: '英文', label: '英文' },
  { id: '日文', label: '日文' },
  { id: '韩文', label: '韩文' },
  { id: '法文', label: '法文' },
];

export default function AIToolbar({ onRewrite, onTranslate, onClose }: AIToolbarProps) {
  const [mode, setMode] = useState<'menu' | 'rewrite' | 'translate'>('menu');

  if (mode === 'rewrite') {
    return (
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 animate-scale-in min-w-[180px]">
        <div className="flex items-center justify-between px-1 mb-1.5">
          <button onClick={() => setMode('menu')} className="text-[10px] text-slate-400 hover:text-slate-600">← 返回</button>
          <span className="text-[10px] font-semibold text-slate-500">选择改写风格</span>
        </div>
        <div className="space-y-0.5">
          {REWRITE_STYLES.map(s => (
            <button key={s.id} onClick={() => { onRewrite(s.id); onClose(); }}
              className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 transition-colors flex items-center gap-2">
              <span>{s.icon}</span> {s.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (mode === 'translate') {
    return (
      <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 animate-scale-in min-w-[160px]">
        <div className="flex items-center justify-between px-1 mb-1.5">
          <button onClick={() => setMode('menu')} className="text-[10px] text-slate-400 hover:text-slate-600">← 返回</button>
          <span className="text-[10px] font-semibold text-slate-500">选择目标语言</span>
        </div>
        <div className="space-y-0.5">
          {LANGUAGES.map(l => (
            <button key={l.id} onClick={() => { onTranslate(l.id); onClose(); }}
              className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 transition-colors">
              🌐 {l.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Main menu
  return (
    <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 animate-scale-in min-w-[140px]">
      <button onClick={() => setMode('rewrite')}
        className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 transition-colors flex items-center gap-2">
        ✨ AI 改写
      </button>
      <button onClick={() => setMode('translate')}
        className="w-full text-left px-2.5 py-1.5 rounded text-xs hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 transition-colors flex items-center gap-2">
        🌐 AI 翻译
      </button>
    </div>
  );
}
