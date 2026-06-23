import { useState } from 'react';
import katex from 'katex';

interface PresetEquation {
  category: string;
  name: string;
  latex: string;
  preview: string;
}

const PRESET_EQUATIONS: PresetEquation[] = [
  // ===== 代数 =====
  { category: '代数', name: '平方根', latex: '\\sqrt{x}', preview: '√x' },
  { category: '代数', name: 'n 次方根', latex: '\\sqrt[n]{x}', preview: 'ⁿ√x' },
  { category: '代数', name: '分数', latex: '\\frac{a}{b}', preview: 'a/b' },
  { category: '代数', name: '绝对值', latex: '|x|', preview: '|x|' },
  { category: '代数', name: '幂运算', latex: 'x^{n}', preview: 'xⁿ' },
  { category: '代数', name: '下标', latex: 'x_{n}', preview: 'xₙ' },
  // ===== 微积分 =====
  { category: '微积分', name: '导数', latex: '\\frac{dy}{dx}', preview: 'dy/dx' },
  { category: '微积分', name: '偏导数', latex: '\\frac{\\partial f}{\\partial x}', preview: '∂f/∂x' },
  { category: '微积分', name: '积分', latex: '\\int_{a}^{b} f(x)\\,dx', preview: '∫f(x)dx' },
  { category: '微积分', name: '二重积分', latex: '\\iint_{D} f(x,y)\\,dA', preview: '∬f dA' },
  { category: '微积分', name: '极限', latex: '\\lim_{x \\to \\infty} f(x)', preview: 'lim f(x)' },
  { category: '微积分', name: '求和', latex: '\\sum_{i=1}^{n} x_{i}', preview: 'Σxᵢ' },
  { category: '微积分', name: '无穷乘积', latex: '\\prod_{i=1}^{n} x_{i}', preview: 'Πxᵢ' },
  // ===== 线性代数 =====
  { category: '线性代数', name: '矩阵 2×2', latex: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}', preview: '[a b; c d]' },
  { category: '线性代数', name: '矩阵 3×3', latex: '\\begin{pmatrix} a & b & c \\\\ d & e & f \\\\ g & h & i \\end{pmatrix}', preview: '[a,b,c; …]' },
  { category: '线性代数', name: '行列式', latex: '\\begin{vmatrix} a & b \\\\ c & d \\end{vmatrix}', preview: '|a b; c d|' },
  { category: '线性代数', name: '向量', latex: '\\vec{v} = (x, y, z)', preview: 'v⃗ = (x,y,z)' },
  // ===== 希腊字母 =====
  { category: '希腊字母', name: 'α (alpha)', latex: '\\alpha', preview: 'α' },
  { category: '希腊字母', name: 'β (beta)', latex: '\\beta', preview: 'β' },
  { category: '希腊字母', name: 'γ (gamma)', latex: '\\gamma', preview: 'γ' },
  { category: '希腊字母', name: 'δ (delta)', latex: '\\delta', preview: 'δ' },
  { category: '希腊字母', name: 'π (pi)', latex: '\\pi', preview: 'π' },
  { category: '希腊字母', name: 'θ (theta)', latex: '\\theta', preview: 'θ' },
  { category: '希腊字母', name: 'λ (lambda)', latex: '\\lambda', preview: 'λ' },
  { category: '希腊字母', name: 'Σ (Sigma)', latex: '\\Sigma', preview: 'Σ' },
  { category: '希腊字母', name: 'Ω (Omega)', latex: '\\Omega', preview: 'Ω' },
  { category: '希腊字母', name: 'Δ (Delta)', latex: '\\Delta', preview: 'Δ' },
  // ===== 符号 =====
  { category: '符号', name: '约等于', latex: '\\approx', preview: '≈' },
  { category: '符号', name: '不等于', latex: '\\neq', preview: '≠' },
  { category: '符号', name: '小于等于', latex: '\\le', preview: '≤' },
  { category: '符号', name: '大于等于', latex: '\\ge', preview: '≥' },
  { category: '符号', name: '无穷大', latex: '\\infty', preview: '∞' },
  { category: '符号', name: '乘以', latex: '\\times', preview: '×' },
  { category: '符号', name: '属于', latex: '\\in', preview: '∈' },
];

interface EquationLibraryProps {
  onInsert: (latex: string) => void;
  onClose: () => void;
}

export default function EquationLibrary({ onInsert, onClose }: EquationLibraryProps) {
  const [activeCategory, setActiveCategory] = useState('代数');

  const categories = [...new Set(PRESET_EQUATIONS.map(e => e.category))];
  const filtered = PRESET_EQUATIONS.filter(e => e.category === activeCategory);

  return (
    <div className="absolute left-0 top-full mt-2 z-50 bg-white border border-slate-200 rounded-xl shadow-xl w-[420px] animate-scale-in overflow-hidden">
      {/* 头部 */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">📐 公式库</h3>
        <button onClick={onClose} className="text-slate-300 hover:text-slate-600 p-0.5 rounded transition-colors">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* 分类标签 */}
      <div className="px-3 py-2 border-b border-slate-100 flex gap-1 overflow-x-auto">
        {categories.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
              cat === activeCategory
                ? 'bg-indigo-100 text-indigo-700'
                : 'text-slate-500 hover:bg-slate-100'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 公式列表 */}
      <div className="p-2 max-h-64 overflow-y-auto grid grid-cols-2 gap-1.5">
        {filtered.map((eq, i) => (
          <EquationCard key={i} equation={eq} onInsert={onInsert} />
        ))}
      </div>
    </div>
  );
}

/* ===== 单个公式卡片 ===== */
function EquationCard({ equation, onInsert }: { equation: PresetEquation; onInsert: (latex: string) => void }) {
  const [previewHtml, setPreviewHtml] = useState('');

  // 渲染预览
  useState(() => {
    try {
      const html = katex.renderToString(equation.latex, {
        throwOnError: false,
        displayMode: true,
        trust: true,
      });
      setPreviewHtml(html);
    } catch {
      setPreviewHtml(equation.preview);
    }
  });

  return (
    <button
      onClick={() => onInsert(equation.latex)}
      className="flex flex-col items-start gap-1.5 p-2.5 rounded-lg border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/50 transition-all text-left group"
    >
      {/* 公式预览 */}
      <div className="w-full flex items-center justify-center min-h-[36px] bg-slate-50 rounded-md px-1 py-1.5 group-hover:bg-white transition-colors">
        {previewHtml ? (
          <span
            className="katex-preview text-xs leading-none"
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        ) : (
          <span className="text-xs text-slate-400">{equation.preview}</span>
        )}
      </div>
      {/* 名称 */}
      <div className="w-full flex items-center justify-between">
        <span className="text-[11px] font-medium text-slate-600">{equation.name}</span>
        <span className="text-[9px] text-slate-300 font-mono opacity-0 group-hover:opacity-100 transition-opacity truncate max-w-[100px]">
          {equation.latex}
        </span>
      </div>
    </button>
  );
}
