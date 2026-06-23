import { useState, type KeyboardEvent, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { uploadImage } from '../api/upload';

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

interface BlockInputProps {
  onAddBlock: (type: string, content: string) => void;
  editingBlockId: string | null;
  defaultType?: string;
  onTypeChange?: (type: string) => void;
  onBackspaceEmpty?: () => void;
  hasBlocks: boolean;
}

export default function BlockInput({
  onAddBlock, editingBlockId, defaultType = 'paragraph',
  onTypeChange, onBackspaceEmpty, hasBlocks,
}: BlockInputProps) {
  const [type, setType] = useState(defaultType);
  const [content, setContent] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [menuIdx, setMenuIdx] = useState(0);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Sync type when defaultType changes from parent
  useEffect(() => { setType(defaultType); }, [defaultType]);

  const closeMenu = () => { setShowMenu(false); setMenuIdx(0); };

  const handleAdd = () => {
    if (!content.trim()) return;
    onAddBlock(type, content.trim());
    setContent('');
    closeMenu();
    inputRef.current?.focus();
  };

  // Image upload handler
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      onAddBlock('image', url);
      toast.success('图片上传成功');
    } catch (err: any) {
      toast.error(err.message || '图片上传失败');
    } finally {
      setUploading(false);
      // Reset file input
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    // Menu navigation
    if (showMenu) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMenuIdx(i => (i + 1) % BLOCK_TYPES.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMenuIdx(i => (i - 1 + BLOCK_TYPES.length) % BLOCK_TYPES.length); return; }
      if (e.key === 'Enter') { e.preventDefault(); selectType(BLOCK_TYPES[menuIdx].value); return; }
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
    }

    // Add block on Enter
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (editingBlockId) return;
      handleAdd();
      return;
    }

    // Backspace on empty → delete last block
    if (e.key === 'Backspace' && content === '' && hasBlocks && !editingBlockId) {
      e.preventDefault();
      onBackspaceEmpty?.();
      return;
    }

    // Slash menu
    if (e.key === '/' && !content && !showMenu) {
      e.preventDefault();
      setShowMenu(true);
      setMenuIdx(0);
      return;
    }
  };

  const selectType = (t: string) => {
    setType(t);
    onTypeChange?.(t);
    closeMenu();
    inputRef.current?.focus();
  };

  const handleChange = (val: string) => {
    setContent(val);
    if (showMenu && val === '') closeMenu();
    if (val === '/' && !showMenu) { setShowMenu(true); setContent(''); }
  };

  const currentType = BLOCK_TYPES.find(t => t.value === type);

  return (
    <div className="relative">
      {/* Input row */}
      <div className="flex gap-2 items-center">
        <span className="flex-shrink-0 px-2.5 py-2 text-[11px] font-medium bg-slate-100 text-slate-500 rounded-lg select-none border border-slate-200 min-w-[56px] text-center">
          {currentType?.icon} {currentType?.label}
        </span>
        <input
          ref={inputRef}
          placeholder={editingBlockId ? '编辑中…' : '输入文字，按 Enter 创建 Block'}
          value={showMenu ? '/' : content}
          onChange={e => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={!!editingBlockId}
          className="flex-1 px-4 py-2 border border-slate-200 rounded-lg text-sm bg-white hover:border-slate-300 focus:border-indigo-500 outline-none transition-colors placeholder:text-slate-400 disabled:bg-slate-50 disabled:text-slate-400"
        />

        {/* Upload image button */}
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading || !!editingBlockId}
          className="flex-shrink-0 p-2 border border-slate-200 rounded-lg text-slate-400 hover:text-indigo-500 hover:border-indigo-300 hover:bg-indigo-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="上传图片"
        >
          {uploading ? (
            <div className="w-4 h-4 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageUpload}
        />
      </div>

      {/* Slash menu popup */}
      {showMenu && (
        <div className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50 animate-scale-in">
          <div className="px-2 py-1 border-b border-slate-100">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">选择 Block 类型</span>
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {BLOCK_TYPES.map((t, i) => (
              <button key={t.value} onClick={() => selectType(t.value)} onMouseEnter={() => setMenuIdx(i)}
                className={`w-full text-left px-3 py-2 text-xs flex items-center gap-3 transition-colors ${
                  i === menuIdx ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
                }`}>
                <span className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 text-[11px] font-bold text-slate-500 flex-shrink-0">{t.icon}</span>
                <span className="font-medium">{t.label}</span>
                <span className="ml-auto text-[10px] text-slate-400">{i === 0 ? '默认' : ''}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export { BLOCK_TYPES };
