import { useState, useCallback, useRef } from 'react';
import { aiContinueStream, type AIContinueRequest } from '../services/ai';

export function useAIStream() {
  const [streaming, setStreaming] = useState(false);   // 是否正在接收数据
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);      // 是否已生成完毕（面板保留）
  const bufferRef = useRef('');
  const abortRef = useRef<AbortController | null>(null);

  const startStream = useCallback((request: AIContinueRequest) => {
    setStreaming(true);
    setFinished(false);
    setText('');
    setError('');
    bufferRef.current = '';

    aiContinueStream(
      request,
      (chunk) => {
        bufferRef.current += chunk;
        setText(bufferRef.current);
      },
      (err) => {
        setError(err);
        setStreaming(false);
        setFinished(true);  // 失败也保留面板让用户看到错误
      },
      () => {
        setStreaming(false);
        setFinished(true);  // 生成完毕，保留面板
      },
    );
  }, []);

  const cancelStream = useCallback(() => {
    setStreaming(false);
    setFinished(false);
    setText('');
    setError('');
  }, []);

  /** 面板是否可见：正在流式生成 OR 已生成完毕 */
  const visible = streaming || finished;

  return { streaming, text, error, finished, visible, startStream, cancelStream };
}
