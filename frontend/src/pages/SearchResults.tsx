import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import client from '../api/client';

interface SearchResult {
  id: string;
  title: string;
  workspace_id: string;
  path: string;
  match_type: 'title' | 'content';
  created_at: string | null;
  updated_at: string | null;
}

/** 将搜索结果路径高亮，匹配词加粗 */
function highlightPath(path: string, query: string): React.ReactNode {
  if (!query.trim()) return path;
  const parts = path.split(new RegExp(`(${escapeRegExp(query)})`, 'gi'));
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase()
      ? <mark key={i} className="bg-indigo-100 text-indigo-700 rounded px-0.5">{part}</mark>
      : part
  );
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default function SearchResults() {
  const [searchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const navigate = useNavigate();
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) return;
    setLoading(true);
    client
      .get<SearchResult[]>('/search/', { params: { q: query } })
      .then((res) => setResults(res.data))
      .catch(() => toast.error('搜索失败'))
      .finally(() => setLoading(false));
  }, [query]);

  useEffect(() => {
    if (results.length > 0) {
      document.title = `搜索: ${query} - AI 文档协作平台`;
    }
  }, [results, query]);

  return (
    <div className="min-h-screen bg-white">
      {/* 顶部搜索栏 */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-lg border-b border-slate-200/60 shadow-sm">
        <div className="max-w-3xl mx-auto px-6 py-3 flex items-center gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors flex-shrink-0"
            title="返回"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-[15px] font-semibold text-slate-900">搜索结果</h1>
            <p className="text-xs text-slate-400">
              &ldquo;{query}&rdquo; — {loading ? '搜索中...' : `${results.length} 条结果`}
            </p>
          </div>
        </div>
      </header>

      {/* 结果列表 */}
      <main className="max-w-3xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : results.length === 0 ? (
          <div className="text-center py-20">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-slate-50 mb-4">
              <svg className="w-8 h-8 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <h3 className="text-base font-semibold text-slate-600 mb-1">没有找到相关文档</h3>
            <p className="text-sm text-slate-400">试试其他关键词</p>
          </div>
        ) : (
          <div className="space-y-2">
            {results.map((doc) => (
              <button
                key={doc.id}
                onClick={() => navigate(`/dashboard?highlight=${doc.id}`)}
                className="w-full text-left px-4 py-3 rounded-xl border border-slate-200 hover:border-indigo-300 hover:shadow-sm bg-white transition-all group"
              >
                <div className="flex items-start gap-3">
                  {/* 图标 */}
                  <div className="w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg className="w-5 h-5 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>

                  <div className="min-w-0 flex-1">
                    {/* 文档标题（高亮匹配词） */}
                    <p className="text-sm font-semibold text-slate-800">
                      {highlightPath(doc.title, query)}
                    </p>

                    {/* 路径面包屑 */}
                    <div className="flex items-center gap-1 mt-1.5 text-[11px] text-slate-400">
                      <svg className="w-3 h-3 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                      </svg>
                      <span className="truncate">{highlightPath(doc.path, query)}</span>
                    </div>

                    {/* 匹配类型标记 */}
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                        doc.match_type === 'title'
                          ? 'bg-blue-50 text-blue-600'
                          : 'bg-amber-50 text-amber-600'
                      }`}>
                        {doc.match_type === 'title' ? '标题匹配' : '内容匹配'}
                      </span>
                      <span className="text-[10px] text-slate-300">
                        更新于 {doc.updated_at ? new Date(doc.updated_at).toLocaleString('zh-CN') : '未知'}
                      </span>
                    </div>
                  </div>

                  <svg className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 flex-shrink-0 mt-3 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
