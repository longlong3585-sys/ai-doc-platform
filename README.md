# AI 文档协作平台 (Notion Clone)

一个支持 **Block-based 富文本编辑**、**实时协作锁**、**权限管理** 的文档协作工具。对标 Notion/飞书文档，聚焦个人知识管理 + 小团队协作场景。

## ✨ 核心功能

| 功能模块 | 说明 |
|----------|------|
| 🔐 用户认证 | JWT + Refresh Token 双令牌机制，bcrypt 密码加密 |
| 📁 工作空间 | 个人空间 + 团队空间隔离，支持无限层级文档树 |
| 📝 Block 编辑器 | 7 种 Block 类型（段落/标题/待办/代码/引用/公式/图片），拖拽排序 |
| 🔗 分享链接 | 公开访问 + 密码保护 + 过期时间 |
| 🛡️ RBAC 权限 | Owner / Editor / Viewer 三级权限控制 |
| 🤖 AI 助手 | 基于 DeepSeek API 的智能续写、改写、翻译（支持 @ 引用段落）|
| 🔍 全文搜索 | PostgreSQL 全文检索，支持中文分词，显示文档路径 |
| 🖼️ 图片上传 | 支持拖拽/粘贴/点击上传，本地存储 |
| 📐 公式支持 | LaTeX 公式块 + 行内公式 \$...\$ + 公式库模板 |
| 🛠️ 管理后台 | 用户管理、文档管理、平台数据统计 |

## 🛠️ 技术栈

### 后端
- **框架**: FastAPI (异步 API)
- **ORM**: SQLAlchemy 2.0
- **数据库**: PostgreSQL (主库) + Redis (缓存/会话)
- **任务队列**: Celery (异步任务)
- **AI**: DeepSeek API (OpenAI SDK)
- **部署**: Docker + Docker Compose

### 前端
- **框架**: React 19 + TypeScript
- **构建工具**: Vite
- **状态管理**: Zustand
- **UI**: Tailwind CSS + shadcn/ui
- **编辑器**: Plate (基于 Slate)
- **公式渲染**: KaTeX

## 🚀 快速开始

### 前置要求
- Docker & Docker Compose
- Node.js 18+
- Python 3.10+

### 1. 克隆项目
```bash
git clone https://github.com/longlong3585-sys/ai-doc-platform.git
cd ai-doc-platform