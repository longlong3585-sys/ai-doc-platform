import { useState, useRef, useEffect } from 'react';

const BLOCK_TYPES = [
  { value: 'paragraph', label: '段落', icon: '¶' },
  { value: 'heading1', label: '标题 1', icon: 'H1' },
  { value: 'heading2', label: '标题 2', icon: 'H2' },
  { value: 'heading3', label: '标题 3', icon: 'H3' },
  { value: 'todo', label: '待办', icon: '☑' },
  { value: 'quote', label: '引用', icon: '"' },
  { value: 'code', label: '代码', icon: '</>' },
  { value: 'equation', label: '公式', icon: 'Σ' },
  { value: 'image', label: '图片', icon: '🖼' },
] as const;

interface BlockTypeMenuProps {
  currentType: string;
  onChangeType: (newType: string) => void;
}

export default function BlockTypeMenu({ currentType, onChangeType }: BlockTypeMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div ref={ref} className="relative inline-flex">
      {/* Trigger button */}
      <button
        onClick={(e) => { e.stopPropagation(); setOpen(!open); }}
        className="text-slate-300 hover:text-indigo-500 hover:bg-indigo-50 p-1 rounded transition-colors"
        title="切换 Block 类型"
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      </button>

      {/* Dropdown menu */}
      {open && (
        <div className="absolute left-0 top-full mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1 animate-scale-in overflow-hidden">
          <div className="px-3 py-1.5 border-b border-slate-100">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">切换为</span>
          </div>
          {BLOCK_TYPES.map(t => (
            <button
              key={t.value}
              onClick={(e) => { e.stopPropagation(); onChangeType(t.value); setOpen(false); }}
              className={`w-full text-left px-3 py-1.5 text-xs flex items-center gap-2.5 transition-colors ${
                t.value === currentType
                  ? 'bg-indigo-50 text-indigo-600 font-medium'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <span className="w-5 h-5 flex items-center justify-center rounded bg-slate-100 text-[10px] font-bold text-slate-500 flex-shrink-0">
                {t.icon}
              </span>
              {t.label}
              {t.value === currentType && (
                <svg className="w-3.5 h-3.5 ml-auto text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
