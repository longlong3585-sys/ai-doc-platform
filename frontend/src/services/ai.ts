const BASE = 'http://127.0.0.1:8000';

export interface AIContinueRequest {
  context: string;
  max_tokens?: number;
}

export interface AIRewriteRequest {
  text: string;
  style: '润色' | '精简' | '扩写' | '正式' | '口语化';
  max_tokens?: number;
}

export interface AITranslateRequest {
  text: string;
  target_language: string;
  max_tokens?: number;
}

/** 流式续写：逐 chunk 回调 */
export async function aiContinueStream(
  request: AIContinueRequest,
  onChunk: (chunk: string) => void,
  onError: (err: string) => void,
  onComplete: () => void,
) {
  const token = localStorage.getItem('access_token');
  try {
    const response = await fetch(`${BASE}/api/v1/ai/continue`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ detail: 'AI 请求失败' }));
      onError(err.detail || 'AI 请求失败');
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) { onError('无法读取流响应'); return; }
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) { onComplete(); break; }
      onChunk(decoder.decode(value, { stream: true }));
    }
  } catch (e: unknown) {
    onError(e instanceof Error ? e.message : '未知错误');
  }
}

/** 非流式改写 */
export async function aiRewrite(request: AIRewriteRequest): Promise<string> {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${BASE}/api/v1/ai/rewrite`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw new Error('改写请求失败');
  const data = await response.json();
  return data.result;
}

export interface AIChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIChatRequest {
  messages: AIChatMessage[];
  context?: string;             // 用户 @ 引用的具体 Block 内容
  max_tokens?: number;
  document_info?: string;       // 文档元信息（标题+结构摘要），让 AI 知道当前文档是什么
  workspace_context?: string;   // 工作区其他文档概览
}

/** 自由聊天流式 */
export async function aiChatStream(
  request: AIChatRequest,
  onChunk: (chunk: string) => void,
  onError: (err: string) => void,
  onComplete: () => void,
) {
  const token = localStorage.getItem('access_token');
  try {
    const response = await fetch(`${BASE}/api/v1/ai/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({ detail: 'AI 请求失败' }));
      onError(err.detail || 'AI 请求失败');
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) { onError('无法读取流响应'); return; }
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) { onComplete(); break; }
      onChunk(decoder.decode(value, { stream: true }));
    }
  } catch (e: unknown) {
    onError(e instanceof Error ? e.message : '未知错误');
  }
}

/** 非流式翻译 */
export async function aiTranslate(request: AITranslateRequest): Promise<string> {
  const token = localStorage.getItem('access_token');
  const response = await fetch(`${BASE}/api/v1/ai/translate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw new Error('翻译请求失败');
  const data = await response.json();
  return data.result;
}
