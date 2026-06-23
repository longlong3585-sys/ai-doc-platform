import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { login, isLoading, error, clearError } = useAuthStore();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try { await login(email, password); navigate('/dashboard'); } catch {}
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* 左侧品牌区 */}
      <div className="hidden lg:flex lg:w-[45%] bg-indigo-900 relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0" style={{
          backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(99,102,241,0.15) 0%, transparent 50%), radial-gradient(circle at 80% 80%, rgba(168,85,247,0.06) 0%, transparent 60%)',
        }} />
        <div className="relative z-10 text-center px-12 max-w-md">
          <div className="mb-8 inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/10 backdrop-blur border border-white/10">
            <svg className="w-7 h-7 text-indigo-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white mb-4 tracking-tight">AI 文档协作平台</h1>
          <p className="text-indigo-200/80 text-base leading-relaxed">
            基于 Block 的智能文档编辑器，支持实时协作、版本管理、权限控制和分享链接
          </p>
          <div className="mt-10 grid grid-cols-2 gap-3 text-left">
            {[
              ['块编辑器', '段落/标题/待办/代码'],
              ['拖拽排序', '自由调整 Block 顺序'],
              ['版本管理', '乐观锁 + 冲突检测'],
              ['分享链接', '密码 + 过期时间'],
            ].map(([t, d]) => (
              <div key={t} className="bg-white/5 backdrop-blur rounded-xl px-4 py-3 border border-white/5">
                <div className="text-sm font-medium text-white mb-0.5">{t}</div>
                <div className="text-xs text-indigo-300/50">{d}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="absolute bottom-8 text-indigo-400/25 text-xs tracking-widest">All rights reserved © 2026</div>
      </div>

      {/* 右侧登录卡片 */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-slate-50">
        <div className="w-full max-w-sm animate-slide-up">
          <div className="lg:hidden mb-8 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-indigo-100 mb-3">
              <svg className="w-6 h-6 text-indigo-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
              </svg>
            </div>
            <h1 className="text-xl font-bold text-slate-900">AI 文档协作平台</h1>
          </div>

          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
            <h2 className="text-2xl font-bold text-slate-900 mb-1">欢迎回来</h2>
            <p className="text-sm text-slate-500 mb-6">登录你的账号继续编辑文档</p>

            {error && (
              <div className="mb-5 px-4 py-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-sm flex items-start gap-2">
                <svg className="w-5 h-5 flex-shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                <span className="flex-1">{error}</span>
                <button onClick={clearError} className="text-red-400 hover:text-red-600 flex-shrink-0">&times;</button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">邮箱地址</label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                    placeholder="you@example.com"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm hover:border-slate-300 focus:border-indigo-500 outline-none transition-colors" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">密码</label>
                <div className="relative">
                  <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/></svg>
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
                    placeholder="输入密码"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm hover:border-slate-300 focus:border-indigo-500 outline-none transition-colors" />
                </div>
              </div>
              <button type="submit" disabled={isLoading}
                className="w-full py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm text-sm">
                {isLoading ? '登录中...' : '登 录'}
              </button>
            </form>
            <p className="text-center text-sm text-slate-500 mt-6">
              还没有账号？ <Link to="/register" className="text-indigo-600 hover:text-indigo-800 font-medium">创建新账号</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
