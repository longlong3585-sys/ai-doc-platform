import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { blocksApi, type Block } from '../api/blocks';
import { documentsApi, type Document } from '../api/documents';
import { workspacesApi } from '../api/workspaces';
import ShareDialog from '../components/ShareDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import EditorToolbar from '../components/EditorToolbar';
import BlockInput from '../components/BlockInput';
import BlockTypeMenu from '../components/BlockTypeMenu';
import EmptyEditorGuide from '../components/EmptyEditorGuide';
import EquationLibrary from '../components/EquationLibrary';
import AICommandMenu from '../components/AICommandMenu';
import AIToolbar from '../components/AIToolbar';
import AIChatPanel from '../components/AIChatPanel';
import { aiRewrite, aiTranslate } from '../services/ai';
import { useAIStream } from '../hooks/useAIStream';
import katex from 'katex';

/* ===== 行内公式渲染 ===== */
/** 识别 $...$ 和 \[...\] 语法，用 KaTeX 渲染 */
function renderTextWithMath(raw: string): React.ReactNode {
  const parts = raw.split(/(\\\[[\s\S]*?\\\]|\$[^$\n]+?\$)/g);
  return parts.map((part, i) => {
    if (part.startsWith('$$') && part.endsWith('$$')) {
      return renderKatexPart(part.slice(2, -2), true, i);
    }
    if (part.startsWith('\\[') && part.endsWith('\\]')) {
      return renderKatexPart(part.slice(2, -2), true, i);
    }
    if (part.startsWith('$') && part.endsWith('$')) {
      return renderKatexPart(part.slice(1, -1), false, i);
    }
    return <span key={i}>{part}</span>;
  });
}

function renderKatexPart(latex: string, displayMode: boolean, key: number): React.ReactNode {
  try {
    const html = katex.renderToString(latex, {
      throwOnError: false,
      displayMode,
      trust: true,
    });
    return (
      <span
        key={key}
        dangerouslySetInnerHTML={{ __html: html }}
        className={displayMode ? 'block text-center my-2' : ''}
      />
    );
  } catch {
    return (
      <span key={key} className="text-red-500 bg-red-50 rounded px-1">
        {latex}
      </span>
    );
  }
}

/* ===== 常量 ===== */
const BLOCK_TYPES = [
  { value: 'paragraph', label: '段落' },
  { value: 'heading1', label: '标题 1' },
  { value: 'heading2', label: '标题 2' },
  { value: 'heading3', label: '标题 3' },
  { value: 'todo', label: '待办' },
  { value: 'quote', label: '引用' },
  { value: 'code', label: '代码' },
  { value: 'equation', label: '公式' },
  { value: 'image', label: '图片' },
] as const;

function getText(c: unknown): string {
  if (typeof c === 'object' && c !== null) {
    const obj = c as Record<string, unknown>;
    return (obj.latex as string) || (obj.url as string) || (obj.text as string) || '';
  }
  return String(c ?? '');
}
function getChecked(c: unknown): boolean {
  if (typeof c === 'object' && c !== null) return !!(c as Record<string, unknown>).checked;
  return false;
}

/* ===== 六点拖拽手柄 ===== */
function DragHandleIcon() {
  return (
    <svg className="w-[18px] h-[18px]" viewBox="0 0 16 16" fill="currentColor">
      <circle cx="5" cy="3" r="1.5"/><circle cx="11" cy="3" r="1.5"/>
      <circle cx="5" cy="8" r="1.5"/><circle cx="11" cy="8" r="1.5"/>
      <circle cx="5" cy="13" r="1.5"/><circle cx="11" cy="13" r="1.5"/>
    </svg>
  );
}

/* ===== 按类型渲染 Block 内容 ===== */
function renderBlockContent(
  block: Block,
  checked: boolean,
  text: string,
  onToggleTodo: (b: Block) => void,
) {
  switch (block.block_type) {
    case 'heading1':
      return (
        <h1 className="text-3xl leading-tight font-bold text-black mt-6 mb-2 whitespace-pre-wrap">
          {text || <span className="text-gray-300 italic">空标题</span>}
        </h1>
      );
    case 'heading2':
      return (
        <h2 className="text-2xl leading-snug font-bold text-black mt-5 mb-1.5 whitespace-pre-wrap">
          {text || <span className="text-gray-300 italic">空标题</span>}
        </h2>
      );
    case 'heading3':
      return (
        <h3 className="text-lg leading-normal font-semibold text-black mt-4 mb-1 whitespace-pre-wrap">
          {text || <span className="text-gray-300 italic">空标题</span>}
        </h3>
      );
    case 'quote':
      return (
        <blockquote className="pl-4 border-l-4 border-gray-300 text-gray-600 text-base leading-relaxed my-2 italic whitespace-pre-wrap">
          {text || <span className="text-gray-300">空引用</span>}
        </blockquote>
      );
    case 'code':
      return (
        <pre className="bg-gray-900 text-gray-200 text-sm font-mono leading-relaxed p-3 rounded-lg overflow-x-auto my-2">
          <code>{text || ''}</code>
        </pre>
      );
    case 'image': {
      const imageUrl = (block.content as Record<string, unknown>).url as string || text || '';
      const altText = (block.content as Record<string, unknown>).alt as string || '图片';
      return (
        <div className="my-2 rounded-lg overflow-hidden border border-gray-100">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={altText}
              className="w-full max-h-[600px] object-contain rounded-lg bg-gray-50"
              loading="lazy"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
                (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
              }}
            />
          ) : null}
          <div className={`${imageUrl ? 'hidden' : ''} bg-gray-50 rounded-lg p-8 text-center text-gray-400`}>
            <div className="text-4xl mb-2">🖼️</div>
            <div className="text-sm">图片加载失败或已删除</div>
          </div>
        </div>
      );
    }
    case 'equation': {
      const latex = (block.content as Record<string, unknown>).latex as string || text || '';
      let renderedHtml = '';
      let renderError = false;

      if (latex.trim()) {
        try {
          renderedHtml = katex.renderToString(latex, {
            throwOnError: true,
            displayMode: true,
            trust: true,
          });
        } catch (e) {
          renderError = true;
          renderedHtml = `<span class="text-red-500">公式渲染错误: ${(e as Error).message}</span>`;
        }
      }

      return (
        <div className="my-4 py-3 px-4 bg-gray-50 rounded-lg border border-gray-100 text-center">
          {latex.trim() ? (
            renderError ? (
              <div dangerouslySetInnerHTML={{ __html: renderedHtml }} />
            ) : (
              <div
                className="katex-wrapper"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
            )
          ) : (
            <span className="text-gray-400 text-sm">输入 LaTeX 公式</span>
          )}
          <div className="text-xs text-gray-400 mt-2 font-mono">
            {latex || '(空)'}
          </div>
        </div>
      );
    }
    case 'todo':
      return (
        <div className="flex items-center gap-2 my-0.5">
          <input
            type="checkbox"
            checked={checked}
            onChange={() => onToggleTodo(block)}
            onClick={(e) => e.stopPropagation()}
            className="w-4 h-4 cursor-pointer rounded border-gray-300 accent-gray-900"
          />
          <span className={checked ? 'line-through text-gray-400' : 'text-gray-900'}>
            {text || <span className="text-gray-300 italic">空待办项</span>}
          </span>
        </div>
      );
    case 'paragraph':
    default:
      return (
        <p className="text-base leading-relaxed text-gray-900 my-0.5 whitespace-pre-wrap">
          {text ? renderTextWithMath(text) : <span className="text-gray-300 italic">点击输入内容...</span>}
        </p>
      );
  }
}

/* ===== SortableBlock ===== */
interface SortableBlockProps {
  block: Block;
  isEditing: boolean;
  editContent: string;
  editType: string;
  onEdit: (b: Block) => void;
  onDelete: (id: string) => void;
  onToggleTodo: (b: Block) => void;
  onChangeBlockType: (blockId: string, newType: string) => void;
  onEditContentChange: (v: string) => void;
  onEditTypeChange: (v: string) => void;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
}

/* ===== Block 间插入按钮 ===== */
function InsertBetween({ onClick }: { onClick: () => void }) {
  return (
    <div className="h-[3px] group-hover:h-[28px] transition-all duration-150 flex items-center justify-center cursor-pointer"
      onClick={onClick}>
      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center w-full">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 border border-slate-200 text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 text-xs font-bold mx-2 flex-shrink-0 transition-colors"
          title="在此处插入新 Block">
          +
        </span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>
    </div>
  );
}

function SortableBlock(p: SortableBlockProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.block.id });
  const dragStyle = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : undefined,
  };
  const [showEquationLib, setShowEquationLib] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 自适应 textarea 高度
  useEffect(() => {
    if (p.isEditing && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.max(100, textareaRef.current.scrollHeight) + 'px';
    }
  }, [p.editContent, p.isEditing]);

  // ===== 编辑模式 =====
  if (p.isEditing) {
    return (
      <div ref={setNodeRef} style={dragStyle}
        className="group relative bg-blue-50 ring-2 ring-blue-400 rounded-lg px-3 py-3 animate-scale-in">
        <div className="flex items-center gap-2 mb-3">
          <span className="flex items-center gap-1.5 text-[11px] text-blue-600 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            正在编辑...
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            {/* 公式库按钮 — 仅在编辑公式时显示 */}
            {p.editType === 'equation' && (
              <div className="relative">
                <button
                  onClick={() => setShowEquationLib(!showEquationLib)}
                  className="px-2 py-1 text-[11px] font-medium rounded border border-blue-200 bg-white text-blue-600 hover:bg-blue-100 transition-colors"
                >
                  📐 公式库
                </button>
                {showEquationLib && (
                  <EquationLibrary
                    onInsert={(latex) => {
                      p.onEditContentChange(latex);
                    }}
                    onClose={() => setShowEquationLib(false)}
                  />
                )}
              </div>
            )}
            <select value={p.editType} onChange={e => p.onEditTypeChange(e.target.value)}
              className="border border-gray-200 rounded px-2 py-1 text-[11px] bg-white font-medium focus:border-blue-500 outline-none transition-colors">
              {BLOCK_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
        </div>
        <div className="flex gap-2 items-start">
          <textarea ref={textareaRef} value={p.editContent} onChange={e => p.onEditContentChange(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); p.onSaveEdit(p.block.id); } }}
            placeholder={
              p.editType === 'equation' ? '输入 LaTeX 公式，或点击「公式库」选择模板...' :
              p.editType === 'image' ? '输入图片 URL...' :
              '输入内容... Enter 保存 · Shift+Enter 换行'
            }
            className={`flex-1 px-4 py-2.5 border border-blue-200 rounded text-sm bg-white resize-none focus:border-blue-400 outline-none transition-colors min-h-[80px] ${p.editType === 'equation' ? 'font-mono' : ''}`}
            autoFocus />
          {p.editType === 'image' && p.editContent && (
            <div className="flex-shrink-0 w-24 h-24 rounded border border-blue-200 overflow-hidden bg-gray-50">
              <img src={p.editContent} alt="预览" className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = ''; }} />
            </div>
          )}
          <div className="flex flex-col gap-1.5 flex-shrink-0">
            <button onClick={() => p.onSaveEdit(p.block.id)}
              className="px-4 py-2 bg-blue-600 text-white rounded text-xs font-semibold transition-colors shadow-sm hover:bg-blue-700">
              保存
            </button>
            <button onClick={p.onCancelEdit}
              className="px-4 py-2 bg-gray-100 text-gray-600 rounded text-xs font-medium transition-colors hover:bg-gray-200">
              取消
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== 浏览模式 =====
  const text = getText(p.block.content);
  const checked = getChecked(p.block.content);

  return (
    <div ref={setNodeRef} style={dragStyle} {...attributes} {...listeners}
      className={`group relative px-2 py-0.5 rounded transition-all duration-150 cursor-text
        ${isDragging ? 'opacity-50 shadow-lg' : 'hover:bg-gray-50'}
      `}>
      {/* 拖拽手柄 — 绝对定位在左侧 */}
      <div className="absolute left-0 top-1/2 -translate-y-1/2 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
        style={{ marginLeft: '-1.5rem' }}>
        <DragHandleIcon />
      </div>

      {/* Block 内容 — 点击进入编辑 */}
      <div className="ml-2" onClick={() => p.onEdit(p.block)}>
        {renderBlockContent(p.block, checked, text, p.onToggleTodo)}
      </div>

      {/* 操作按钮组 — hover 显示在右侧 */}
      <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity bg-gray-50 rounded px-1">
        <BlockTypeMenu currentType={p.block.block_type} onChangeType={(t) => p.onChangeBlockType(p.block.id, t)} />
        <button onClick={e => { e.stopPropagation(); p.onDelete(p.block.id); }}
          className="text-gray-300 hover:text-red-500 hover:bg-red-50 text-lg leading-none flex-shrink-0 p-1 rounded transition-colors" title="删除">
          ×
        </button>
      </div>
    </div>
  );
}

/* ===== 主编辑器 ===== */
export default function DocumentEditor() {
  const { documentId } = useParams<{ documentId: string }>();
  const navigate = useNavigate();
  const [doc, setDoc] = useState<Document | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [editType, setEditType] = useState<string>('');
  const [lastBlockType, setLastBlockType] = useState<string>('paragraph');
  const [shareOpen, setShareOpen] = useState(false);
  const [confirm, setConfirm] = useState<{ message: string; onConfirm: () => void } | null>(null);

  // ===== AI 状态 =====
  const [showAIMenu, setShowAIMenu] = useState(false);
  const [selectedText, setSelectedText] = useState('');
  const [showAIToolbar, setShowAIToolbar] = useState(false);
  const { streaming: aiStreaming, text: aiStreamText, error: aiError, finished: aiFinished, visible: aiVisible, startStream: startAIStream, cancelStream: cancelAIStream } = useAIStream();
  const [aiActioning, setAiActioning] = useState(false);
  const [showAIChat, setShowAIChat] = useState(false);
  const [chatHistory, setChatHistory] = useState<any>(null);
  const [workspaceDocList, setWorkspaceDocList] = useState<Document[]>([]);
  const mainRef = useRef<HTMLElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => { if (documentId) loadAll(); }, [documentId]);

  const loadAll = async () => {
    if (!documentId) return;
    try { const [a, b] = await Promise.all([documentsApi.get(documentId), blocksApi.list(documentId)]); setDoc(a.data); setBlocks(b.data); document.title = a.data.title + ' - AI 文档协作平台'; }
    catch { toast.error('加载文档失败'); }
  };

  const handleAddBlock = async (type: string, text: string) => {
    if (!text.trim() || !documentId) return;
    try {
      const content = type === 'todo'
        ? { text, checked: false }
        : type === 'equation'
          ? { latex: text, text: text }
          : type === 'image'
            ? { url: text, alt: '' }
            : { text };
      const r = await blocksApi.create(documentId, { block_type: type, content });
      setBlocks(p => [...p, r.data]);
      setLastBlockType(type);
      toast.success('Block 已添加');
    } catch { toast.error('添加失败'); }
  };

  // 在指定位置插入 Block（在 afterBlockId 之后）
  const handleAddBlockAt = useCallback(async (afterBlockId: string | null, type: string) => {
    if (!documentId) return;
    try {
      const r = await blocksApi.create(documentId, { block_type: type, content: { text: '' } });
      setBlocks(p => {
        // 找到 afterBlockId 的索引并插入
        const afterIdx = afterBlockId ? p.findIndex(b => b.id === afterBlockId) : -1;
        const insertIdx = afterIdx >= 0 ? afterIdx + 1 : p.length;
        const newArr = [...p];
        newArr.splice(insertIdx, 0, r.data);
        return newArr;
      });
      // 自动打开编辑
      startEdit(r.data);
      toast.success('已新建 Block');
    } catch { toast.error('插入失败'); }
  }, [documentId]);

  const handleBackspaceLastBlock = () => {
    if (blocks.length === 0 || editingBlockId) return;
    const lastBlock = blocks[blocks.length - 1];
    setConfirm({
      message: '删除最下面的 Block？按 Enter 确认',
      onConfirm: async () => {
        try { await blocksApi.delete(lastBlock.id); setBlocks(p => p.filter(b => b.id !== lastBlock.id)); toast.success('已删除'); }
        catch { toast.error('删除失败'); }
        setConfirm(null);
      },
    });
  };

  const handleQuickCreate = async () => {
    if (!documentId) return;
    try {
      const r = await blocksApi.create(documentId, { block_type: 'paragraph', content: { text: '' } });
      setBlocks(p => [...p, r.data]);
      startEdit(r.data);
      toast.success('已创建 Block，开始编辑吧');
    } catch { toast.error('创建失败'); }
  };

  const handleDelete = (blockId: string) => setConfirm({
    message: '确定要删除这个 Block 吗？',
    onConfirm: async () => {
      try { await blocksApi.delete(blockId); setBlocks(p => p.filter(b => b.id !== blockId)); toast.success('已删除'); }
      catch { toast.error('删除失败'); }
      setConfirm(null);
    },
  });

  const toggleTodo = async (block: Block) => {
    try {
      await blocksApi.update(block.id, { content: { text: getText(block.content), checked: !getChecked(block.content) }, version: block.version });
      await loadAll();
    } catch (e: unknown) {
      if ((e as { response?: { status?: number } })?.response?.status === 409) { toast.error('已被他人修改，已刷新'); await loadAll(); }
    }
  };

  const handleChangeBlockType = async (blockId: string, newType: string) => {
    try {
      const block = blocks.find(b => b.id === blockId);
      if (!block) return;
      await blocksApi.update(blockId, { block_type: newType, version: block.version });
      await loadAll();
      toast.success(`已切换为 ${BLOCK_TYPES.find(t => t.value === newType)?.label || newType}`);
    } catch (e: unknown) {
      if ((e as { response?: { status?: number } })?.response?.status === 409) { toast.error('已被他人修改'); await loadAll(); }
      else toast.error('切换失败');
    }
  };

  const startEdit = (b: Block) => { setEditingBlockId(b.id); setEditContent(getText(b.content)); setEditType(b.block_type); };
  const cancelEdit = () => { setEditingBlockId(null); setEditContent(''); };

  const saveEdit = async (id: string) => {
    if (!editContent.trim()) return;
    try {
      const b = blocks.find(x => x.id === id);
      if (!b) return;
      const c: Record<string, unknown> = editType === 'equation'
        ? { latex: editContent, text: editContent }
        : editType === 'image'
          ? { url: editContent, alt: '' }
          : { text: editContent };
      if (editType === 'todo') c.checked = getChecked(b.content);
      await blocksApi.update(id, { block_type: editType, content: c, version: b.version });
      setEditingBlockId(null);
      await loadAll();
      toast.success('已保存');
    } catch (e: unknown) {
      if ((e as { response?: { status?: number } })?.response?.status === 409) {
        toast.error('已被他人修改');
        setEditingBlockId(null);
        await loadAll();
      } else toast.error('保存失败');
    }
  };

  // ===== AI 处理 =====
  const buildContext = useCallback((currentBlockId?: string): string => {
    const idx = currentBlockId ? blocks.findIndex(b => b.id === currentBlockId) : blocks.length - 1;
    if (idx < 0) return '';
    const start = Math.max(0, idx - 3);
    return blocks.slice(start, idx + 1).map(b => getText(b.content)).filter(Boolean).join('\n\n');
  }, [blocks]);

  // ===== 通用：将文本智能拆分为 Block 并插入，返回创建的 Block ID（用于撤销） =====
  const insertBlocksFromText = useCallback(async (rawText: string): Promise<string[]> => {
    if (!documentId) return [];
    const paragraphs = rawText.trim().split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    const createdIds: string[] = [];
    for (const para of paragraphs) {
      let blockType = 'paragraph';
      let text = para;
      if (/^#+\s/.test(para)) {
        const level = (para.match(/^(#+)\s/) || ['', '#'])[1].length;
        blockType = level <= 2 ? 'heading2' : 'heading3';
        text = para.replace(/^#+\s+/, '');
      }
      const r = await blocksApi.create(documentId, { block_type: blockType, content: { text } });
      setBlocks(p => [...p, r.data]);
      createdIds.push(r.data.id);
    }
    return createdIds;
  }, [documentId]);

  const handleAIContinue = useCallback(() => {
    setShowAIMenu(false);
    const ctx = buildContext(editingBlockId || undefined);
    if (!ctx) { toast.error('请先创建一些内容'); return; }
    startAIStream({ context: ctx, max_tokens: 1024 });
  }, [editingBlockId, blocks, startAIStream, buildContext]);

  const acceptAI = useCallback(async () => {
    if (!aiStreamText.trim()) return;
    try {
      const ids = await insertBlocksFromText(aiStreamText);
      cancelAIStream();
      if (ids.length > 0) {
        toast.success('AI 续写已插入', {
          action: { label: '撤销', onClick: () => undoInsertBlocks(ids) },
          duration: 6000,
        });
      }
    } catch { toast.error('插入失败'); }
  }, [aiStreamText, insertBlocksFromText, cancelAIStream]);

  // ===== AI 聊天相关 =====
  // Block 引用列表
  const blockRefs = blocks.map((b, i) => ({
    id: b.id,
    preview: getText(b.content).slice(0, 60) || '(空)',
    blockType: b.block_type,
    position: i + 1,
  }));

  const getBlockContentById = useCallback((id: string) => {
    const b = blocks.find(x => x.id === id);
    return b ? getText(b.content) : '';
  }, [blocks]);

  // ===== 文档信息摘要：让 AI 知道当前文档是什么 =====
  const documentInfo = (() => {
    if (!doc) return '';
    const title = doc.title || '未命名文档';
    // 取前 8 个 block 的结构概览（只要 heading + 前 50 字文本）
    const structure = blocks.slice(0, 8).map(b => {
      const isHeading = b.block_type.startsWith('heading');
      const prefix = isHeading ? `[标题] ` : '';
      const preview = getText(b.content).slice(0, 50);
      return `${prefix}${preview}${preview.length >= 50 ? '…' : ''}`;
    }).join('\n');
    return `文档标题：${title}\n文档结构概览：\n${structure}`;
  })();

  // ===== 工作区上下文：同 workspace 下的其他文档列表 =====
  const workspaceContext = workspaceDocList
    .filter(d => d.id !== documentId)
    .slice(0, 10)
    .map(d => `- ${d.is_folder ? '📁' : '📄'} ${d.title}`)
    .join('\n');

  // 加载工作区文档列表
  useEffect(() => {
    if (!doc?.workspace_id) return;
    documentsApi.list(doc.workspace_id)
      .then(r => setWorkspaceDocList(r.data))
      .catch(() => { /* 非关键，静默失败 */ });
  }, [doc?.workspace_id]);

  // Undo: 删除指定 ID 的 blocks
  const undoInsertBlocks = useCallback(async (blockIds: string[]) => {
    for (const id of blockIds) {
      try { await blocksApi.delete(id); } catch { /* ignore */ }
    }
    setBlocks(prev => prev.filter(b => !blockIds.includes(b.id)));
    toast.success('已撤销插入');
  }, []);

  // 打开聊天面板时恢复历史
  const handleAIChatToggle = useCallback(() => {
    setShowAIChat(prev => {
      if (!prev && documentId) {
        const saved = localStorage.getItem(`ai_chat_${documentId}`);
        setChatHistory(saved ? JSON.parse(saved) : null);
      }
      return !prev;
    });
  }, [documentId]);

  const handleInsertFromChat = useCallback(async (text: string): Promise<string[]> => {
    const ids = await insertBlocksFromText(text);
    return ids;
  }, [insertBlocksFromText]);

  // ===== Ctrl+K 快捷键 =====
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setShowAIChat(prev => {
          if (!prev && documentId) {
            const saved = localStorage.getItem(`ai_chat_${documentId}`);
            setChatHistory(saved ? JSON.parse(saved) : null);
          }
          return !prev;
        });
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [documentId]);

  // AI 撤销事件监听
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { blockIds: string[] };
      if (detail?.blockIds) undoInsertBlocks(detail.blockIds);
    };
    window.addEventListener('ai-undo-insert', handler);
    return () => window.removeEventListener('ai-undo-insert', handler);
  }, [undoInsertBlocks]);

  // 聊天历史持久化
  const handleChatHistoryChange = useCallback((msgs: any[]) => {
    if (documentId) {
      localStorage.setItem(`ai_chat_${documentId}`, JSON.stringify(msgs));
    }
  }, [documentId]);

  const handleAIRewrite = useCallback(async (style: string) => {
    if (!selectedText.trim()) return;
    setShowAIToolbar(false);
    setAiActioning(true);
    try {
      const result = await aiRewrite({ text: selectedText.trim(), style: style as '润色' | '精简' | '扩写' | '正式' | '口语化' });
      // Replace in current editing block
      if (editingBlockId) {
        setEditContent(prev => prev.replace(selectedText, result));
      } else {
        // Start editing the last paragraph block with replaced text
        const lastPara = [...blocks].reverse().find(b => b.block_type === 'paragraph');
        if (lastPara) {
          const original = getText(lastPara.content);
          const replaced = original.replace(selectedText, result);
          setEditingBlockId(lastPara.id);
          setEditContent(replaced);
          setEditType('paragraph');
        }
      }
      setSelectedText('');
      toast.success('改写完成');
    } catch { toast.error('改写失败'); }
    finally { setAiActioning(false); }
  }, [selectedText, editingBlockId, blocks, setEditContent]);

  const handleAITranslate = useCallback(async (lang: string) => {
    if (!selectedText.trim()) return;
    setShowAIToolbar(false);
    setAiActioning(true);
    try {
      const result = await aiTranslate({ text: selectedText.trim(), target_language: lang });
      if (editingBlockId) {
        setEditContent(prev => prev.replace(selectedText, result));
      } else {
        const lastPara = [...blocks].reverse().find(b => b.block_type === 'paragraph');
        if (lastPara) {
          const original = getText(lastPara.content);
          const replaced = original.replace(selectedText, result);
          setEditingBlockId(lastPara.id);
          setEditContent(replaced);
          setEditType('paragraph');
        }
      }
      setSelectedText('');
      toast.success('翻译完成');
    } catch { toast.error('翻译失败'); }
    finally { setAiActioning(false); }
  }, [selectedText, editingBlockId, blocks, setEditContent]);

  // ===== 选中文字监听 =====
  useEffect(() => {
    const handler = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        // delay hide to allow button clicks
        setTimeout(() => {
          const s2 = window.getSelection();
          if (!s2 || s2.isCollapsed || !s2.toString().trim()) {
            setShowAIToolbar(false);
            setSelectedText('');
          }
        }, 200);
        return;
      }
      setSelectedText(sel.toString().trim());
      setShowAIToolbar(true);
    };
    document.addEventListener('selectionchange', handler);
    return () => document.removeEventListener('selectionchange', handler);
  }, []);

  // ===== 可拖拽分隔线 =====
  const [aiPanelWidth, setAiPanelWidth] = useState(420);
  const dragging = useRef(false);

  const handleDividerMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    dragging.current = true;
    const startX = e.clientX;
    const startW = aiPanelWidth;
    const handleMove = (ev: MouseEvent) => {
      if (!dragging.current) return;
      const newW = Math.max(320, Math.min(700, startW + (startX - ev.clientX)));
      setAiPanelWidth(newW);
    };
    const handleUp = () => {
      dragging.current = false;
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
    };
    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
  }, [aiPanelWidth]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event; if (!over || active.id === over.id) return;
    const oi = blocks.findIndex(b => b.id === active.id), ni = blocks.findIndex(b => b.id === over.id);
    if (oi === -1 || ni === -1) return;
    const nb = arrayMove([...blocks], oi, ni); setBlocks(nb);
    const prev = nb[ni - 1], next = nb[ni + 1]; let pos: number;
    if (!prev && !next) pos = 1.0; else if (!prev) pos = next.position / 2; else if (!next) pos = prev.position + 1.0; else pos = (prev.position + next.position) / 2;
    try { await blocksApi.move(nb[ni].id, pos); await loadAll(); } catch { toast.error('移动失败'); await loadAll(); }
  };

  return (
    <div className="h-screen flex flex-col bg-white overflow-hidden">
      {/* ===== 顶部工具栏 ===== */}
      <EditorToolbar doc={doc} blockCount={blocks.length}
        onBack={() => navigate(doc?.workspace_id ? `/workspace/${doc.workspace_id}` : '/dashboard')} onShare={() => setShareOpen(true)}
        onAIChat={handleAIChatToggle} aiPanelOpen={showAIChat} />

      {/* ===== 主体：左右分栏 ===== */}
      <div className="flex-1 flex min-h-0">
        {/* ===== 左侧：文档工作区 ===== */}
        <main ref={mainRef} className="flex-1 overflow-y-auto relative">
          {/* 内容居中容器 */}
          <div className="max-w-3xl mx-auto px-10 py-8">

            {/* AI 选中文字工具栏（保持浮动在左侧区域内） */}
            {showAIToolbar && selectedText && !aiVisible && (
              <AIToolbar
                onRewrite={(s) => handleAIRewrite(s)}
                onTranslate={(l) => handleAITranslate(l)}
                onClose={() => setShowAIToolbar(false)}
              />
            )}

            {/* AI 续写流式面板 */}
            {aiVisible && (
              <div className={`mb-6 p-4 rounded-xl border animate-fade-in ${
                aiFinished ? 'bg-green-50/50 border-green-200' : 'bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <span className={`text-xs font-semibold flex items-center gap-1.5 ${
                    aiFinished ? 'text-green-700' : 'text-indigo-600'
                  }`}>
                    {aiStreaming ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                    )}
                    {aiStreaming ? 'AI 续写中...' : 'AI 续写完成'}
                  </span>
                  <div className="flex gap-1.5">
                    <button onClick={cancelAIStream}
                      className="px-2.5 py-1 text-[10px] font-medium text-slate-500 hover:text-red-500 bg-white rounded border border-slate-200 hover:border-red-200 transition-colors">
                      ✕ 放弃
                    </button>
                    <button onClick={acceptAI}
                      className="px-2.5 py-1 text-[10px] font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded transition-colors">
                      ✓ 插入文档
                    </button>
                  </div>
                </div>
                <div className="text-sm leading-relaxed text-slate-700 whitespace-pre-wrap min-h-[40px]">
                  {aiStreamText || (aiStreaming ? <span className="text-slate-300">等待生成...</span> : null)}
                </div>
                {aiError && <p className="text-xs text-red-500 mt-1.5">{aiError}</p>}
              </div>
            )}

            {/* AI 改写/翻译加载 */}
            {aiActioning && (
              <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-3">
                <div className="w-4 h-4 border-2 border-amber-300 border-t-amber-600 rounded-full animate-spin" />
                <span className="text-xs text-amber-700 font-medium">AI 处理中...</span>
              </div>
            )}

            {/* Block 列表 */}
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={blocks.map(b => b.id)} strategy={verticalListSortingStrategy}>
                <div>
                  {blocks.length === 0 && <EmptyEditorGuide onQuickCreate={handleQuickCreate} />}
                  {blocks.map((block, idx) => (
                     <div key={block.id} className="group">
                       <SortableBlock block={block}
                        isEditing={editingBlockId === block.id}
                        editContent={editContent} editType={editType}
                        onEdit={startEdit} onDelete={handleDelete} onToggleTodo={toggleTodo}
                        onChangeBlockType={handleChangeBlockType}
                        onEditContentChange={setEditContent} onEditTypeChange={setEditType}
                        onSaveEdit={saveEdit} onCancelEdit={cancelEdit} />
                      {/* 块间插入按钮 — 非编辑模式且非最后一个时显示 */}
                      {!editingBlockId && idx < blocks.length - 1 && (
                        <InsertBetween onClick={() => handleAddBlockAt(block.id, 'paragraph')} />
                      )}
                    </div>
                  ))}
                  {/* 最后一个 block 后的插入按钮（仅在有 block 且非编辑模式时） */}
                  {blocks.length > 0 && !editingBlockId && (
                    <div className="group">
                      <InsertBetween onClick={() => handleAddBlockAt(blocks[blocks.length - 1].id, 'paragraph')} />
                    </div>
                  )}
                </div>
              </SortableContext>
            </DndContext>

            {/* 底部输入栏 */}
            <div className="mt-10">
              <BlockInput
                onAddBlock={handleAddBlock}
                editingBlockId={editingBlockId}
                defaultType={lastBlockType}
                onTypeChange={setLastBlockType}
                onBackspaceEmpty={handleBackspaceLastBlock}
                hasBlocks={blocks.length > 0}
              />
              <p className="text-[11px] text-gray-400 mt-3 text-center">
                拖拽 ⠿ 排序 · 点击编辑 · Enter 创建 · / 切换类型 · Backspace 删除末尾
              </p>
            </div>
          </div>
        </main>

        {/* ===== 可拖拽分隔线 ===== */}
        {showAIChat && (
          <div
            onMouseDown={handleDividerMouseDown}
            className="w-1.5 cursor-col-resize bg-slate-100 hover:bg-indigo-400 active:bg-indigo-500 transition-colors flex-shrink-0 relative group"
            title="拖拽调整宽度"
          >
            <div className="absolute inset-y-0 -left-1 -right-1" />
            <div className="absolute top-1/2 -translate-y-1/2 left-1/2 -translate-x-1/2 w-1 h-8 rounded-full bg-slate-300 group-hover:bg-indigo-300 transition-colors" />
          </div>
        )}

        {/* ===== 右侧：AI 工作区 ===== */}
        {showAIChat && (
          <div className="flex-shrink-0 border-l border-slate-200 bg-white" style={{ width: aiPanelWidth }}>
            <AIChatPanel
              documentId={documentId}
              documentTitle={doc?.title}
              documentInfo={documentInfo}
              workspaceContext={workspaceContext}
              blocks={blockRefs}
              getBlockContent={getBlockContentById}
              onInsertBlocks={handleInsertFromChat}
              initialMessages={chatHistory}
              onHistoryChange={handleChatHistoryChange}
            />
          </div>
        )}
      </div>

      {documentId && <ShareDialog documentId={documentId} open={shareOpen} onClose={() => setShareOpen(false)} />}
      {confirm && <ConfirmDialog message={confirm.message} onConfirm={confirm.onConfirm} onCancel={() => setConfirm(null)} />}
    </div>
  );
}
