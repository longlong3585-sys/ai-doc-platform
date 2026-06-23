import { useState, useRef, useEffect, useCallback } from 'react';
import { aiChatStream, type AIChatMessage } from '../services/ai';
import { toast } from 'sonner';

/** 文档中的 Block 摘要（用于 @ 引用） */
export interface BlockRef {
  id: string;
  preview: string;
  blockType: string;
  position: number;
}

interface AIChatPanelProps {
  documentId?: string;
  documentTitle?: string;
  documentInfo?: string;       // 文档结构摘要（标题+前几个 block）
  workspaceContext?: string;   // 同工作区其他文档概览
  blocks: BlockRef[];
  getBlockContent: (id: string) => string;
  onInsertBlocks: (text: string) => Promise<string[]>;
  initialMessages?: AIChatMessage[] | null;
  onHistoryChange?: (msgs: AIChatMessage[]) => void;
}

export default function AIChatPanel({
  documentId, documentTitle, documentInfo, workspaceContext,
  blocks, getBlockContent, onInsertBlocks,
  initialMessages, onHistoryChange,
}: AIChatPanelProps) {

  // 智能欢迎消息：根据文档类型调整
  const makeWelcomeMsg = (): AIChatMessage => {
    const docHint = documentTitle
      ? `\n\n📄 当前文档：**${documentTitle}**\n我已经了解了这份文档的内容和类型，会根据文档风格帮你写作。`
      : '';
    return {
      role: 'assistant',
      content: `你好！我是 AI 写作助手。${docHint}\n\n试试这些指令：\n• 「请续写一段内容」— 我会匹配当前文档风格\n• 「把这段改写得更正式/更简洁」\n• 「翻译这段为英文」\n• 输入 @ 引用文档具体段落`,
    };
  };

  const [messages, setMessages] = useState<AIChatMessage[]>(
    initialMessages && initialMessages.length > 0 ? initialMessages : [makeWelcomeMsg()]
  );
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const [mentionIdx, setMentionIdx] = useState(0);
  const [referencedBlocks, setReferencedBlocks] = useState<BlockRef[]>([]);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streamingText]);

  const saveHistory = useCallback((msgs: AIChatMessage[]) => {
    if (onHistoryChange) {
      onHistoryChange(msgs);
    } else if (documentId) {
      localStorage.setItem(`ai_chat_${documentId}`, JSON.stringify(msgs));
    }
  }, [documentId, onHistoryChange]);

  const filteredBlocks = mentionFilter
    ? blocks.filter(b => b.preview.toLowerCase().includes(mentionFilter.toLowerCase()) || mentionFilter === '').slice(0, 8)
    : blocks.slice(0, 8);

  const buildContext = (): string => {
    if (referencedBlocks.length > 0) {
      return referencedBlocks
        .map(b => `[Block #${b.position} - ${b.blockType}]\n${getBlockContent(b.id)}`)
        .join('\n\n---\n\n');
    }
    return '';
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || streaming) return;

    const displayText = referencedBlocks.length > 0
      ? text + '\n\n' + referencedBlocks.map(b => `📎 引用: ${b.preview}…`).join('\n')
      : text;

    const userMsg: AIChatMessage = { role: 'user', content: displayText };
    const newMsgs = [...messages, userMsg];
    setMessages(newMsgs);
    saveHistory(newMsgs);
    setInput('');
    setReferencedBlocks([]);
    setStreaming(true);
    setStreamingText('');

    const context = buildContext();
    const sendMsgs = [...messages, { role: 'user' as const, content: text }];

    aiChatStream(
      {
        messages: sendMsgs,
        context,
        document_info: documentInfo || '',
        workspace_context: workspaceContext || '',
        max_tokens: 2048,
      },
      (chunk) => setStreamingText(prev => prev + chunk),
      (err) => { setStreaming(false); toast.error(err); },
      () => {
        setStreaming(false);
        setStreamingText(prev => {
          const finalMsgs = [...newMsgs, { role: 'assistant' as const, content: prev }];
          setMessages(finalMsgs);
          saveHistory(finalMsgs);
          return '';
        });
      },
    );
  };

  const handleInsert = async (text: string) => {
    const insertedIds = await onInsertBlocks(text);
    if (insertedIds.length > 0) {
      toast.success('已插入到文档', {
        action: { label: '撤销', onClick: () => window.dispatchEvent(new CustomEvent('ai-undo-insert', { detail: { blockIds: insertedIds } })) },
        duration: 6000,
      });
    }
  };

  const handleClearHistory = () => {
    setMessages([makeWelcomeMsg()]);
    saveHistory([makeWelcomeMsg()]);
    toast.success('对话已清空');
  };

  const handleInputChange = (val: string) => {
    setInput(val);
    const cursorPos = inputRef.current?.selectionStart || val.length;
    const beforeCursor = val.slice(0, cursorPos);
    const atMatch = beforeCursor.match(/@([\u4e00-\u9fa5\w]*)$/);
    if (atMatch) { setShowMentions(true); setMentionFilter(atMatch[1]); setMentionIdx(0); }
    else { setShowMentions(false); setMentionFilter(''); }
  };

  const insertMention = (block: BlockRef) => {
    const cursorPos = inputRef.current?.selectionStart || input.length;
    const beforeCursor = input.slice(0, cursorPos);
    const atIdx = beforeCursor.lastIndexOf('@');
    const newText = input.slice(0, atIdx) + `@[${block.preview.slice(0, 30)}] ` + input.slice(cursorPos);
    setReferencedBlocks(prev => prev.find(b => b.id === block.id) ? prev : [...prev, block]);
    setInput(newText);
    setShowMentions(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (showMentions) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionIdx(i => Math.min(i + 1, filteredBlocks.length - 1)); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMentionIdx(i => Math.max(i - 1, 0)); return; }
      if (e.key === 'Enter') { e.preventDefault(); if (filteredBlocks[mentionIdx]) insertMention(filteredBlocks[mentionIdx]); return; }
      if (e.key === 'Escape') { e.preventDefault(); setShowMentions(false); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* ===== 头部 ===== */}
      <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-indigo-50 to-purple-50 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center text-white text-xs">✨</div>
          <div>
            <h3 className="text-xs font-semibold text-slate-800">AI 写作助手</h3>
            {referencedBlocks.length > 0 && (
              <span className="text-[9px] text-indigo-500 ml-1">已引用 {referencedBlocks.length} 段</span>
            )}
          </div>
        </div>
        <button onClick={handleClearHistory} className="text-[10px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded hover:bg-white/60 transition-colors">清空</button>
      </div>

      {/* ===== 上下文标签 ===== */}
      {referencedBlocks.length > 0 && (
        <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-100 flex items-center gap-1.5 flex-shrink-0 overflow-x-auto no-scrollbar">
          <span className="text-[9px] text-amber-600 font-medium flex-shrink-0">📎</span>
          {referencedBlocks.map(b => (
            <span key={b.id} className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[9px] whitespace-nowrap flex-shrink-0 max-w-[120px]">
              <span className="truncate">{b.preview.slice(0, 15)}</span>
              <button onClick={() => setReferencedBlocks(prev => prev.filter(x => x.id !== b.id))} className="text-amber-500 hover:text-red-500 leading-none">×</button>
            </span>
          ))}
        </div>
      )}

      {/* ===== 消息列表 ===== */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {messages.map((msg, i) => (
          <ChatBubble key={i} message={msg} onInsert={handleInsert} />
        ))}
        {streaming && streamingText && (
          <ChatBubble message={{ role: 'assistant', content: streamingText }} streaming onInsert={handleInsert} />
        )}
        {streaming && !streamingText && (
          <div className="flex justify-start">
            <div className="bg-slate-100 rounded-2xl rounded-tl-sm px-4 py-3 flex gap-1.5">
              <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ===== @ 提及弹出 ===== */}
      {showMentions && filteredBlocks.length > 0 && (
        <div className="absolute bottom-full left-3 right-3 mb-1 bg-white border border-slate-200 rounded-xl shadow-lg z-50 animate-scale-in max-h-[180px] overflow-y-auto">
          <div className="px-3 py-1.5 border-b border-slate-100">
            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">引用段落</span>
          </div>
          {filteredBlocks.map((b, i) => (
            <button key={b.id} onClick={() => insertMention(b)} onMouseEnter={() => setMentionIdx(i)}
              className={`w-full text-left px-3 py-2 flex items-center gap-2 text-xs transition-colors ${
                i === mentionIdx ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}>
              <span className="w-5 h-5 flex items-center justify-center rounded bg-slate-100 text-[9px] flex-shrink-0">
                {b.blockType === 'heading1' ? 'H1' : b.blockType === 'heading2' ? 'H2' : b.blockType === 'heading3' ? 'H3' : '¶'}
              </span>
              <span className="truncate flex-1">{b.preview}</span>
              <span className="text-[8px] text-slate-400">#{b.position}</span>
            </button>
          ))}
        </div>
      )}

      {/* ===== 输入区 ===== */}
      <div className="px-3 py-2.5 border-t border-slate-100 bg-slate-50/50 flex-shrink-0 relative">
        <div className="flex gap-2 items-end">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={blocks.length > 0 ? '输入指令，@ 引用段落…' : '告诉 AI 你想写什么…'}
            rows={2}
            disabled={streaming}
            className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white resize-none focus:border-indigo-400 outline-none transition-colors placeholder:text-slate-400 disabled:bg-slate-100"
          />
          <button onClick={handleSend} disabled={streaming || !input.trim()}
            className="flex-shrink-0 w-9 h-9 bg-indigo-600 text-white rounded-xl flex items-center justify-center hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            {streaming ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" /></svg>}
          </button>
        </div>
        <p className="text-[8px] text-slate-400 mt-1 text-center">Enter 发送 · @ 引用 · Ctrl+K 唤出</p>
      </div>
    </div>
  );
}

/* ===== 聊天气泡 ===== */
function ChatBubble({ message, streaming, onInsert }: {
  message: AIChatMessage; streaming?: boolean; onInsert: (text: string) => void;
}) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[88%] ${isUser ? 'order-1' : ''}`}>
        <div className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words ${
          isUser ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-slate-100 text-slate-700 rounded-tl-sm'
        }`}>
          {message.content}
        </div>
        {!isUser && message.content && !streaming && (
          <div className="flex items-center gap-1 mt-1 ml-1">
            <button onClick={() => { navigator.clipboard.writeText(message.content); toast.success('已复制'); }}
              className="text-[10px] text-slate-400 hover:text-slate-600 px-1.5 py-0.5 rounded hover:bg-slate-100 transition-colors">📋 复制</button>
            <button onClick={() => onInsert(message.content)}
              className="text-[10px] text-indigo-500 hover:text-indigo-700 font-medium px-1.5 py-0.5 rounded hover:bg-indigo-50 transition-colors">✓ 插入文档</button>
          </div>
        )}
      </div>
    </div>
  );
}
