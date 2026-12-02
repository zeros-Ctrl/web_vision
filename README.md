# Web Vision 多媒体资源私享与聚合平台

**Web Vision** 是一款采用现代极简低不透明度（`15%~30%` Glassmorphism）视觉风格的多媒体资源私享与聚合平台，围绕 **视频区（默认首页）、音乐区、图片区、小说区** 四大核心板块构建，提供流畅的在线播放/阅读、文件上传归档、本地文件导出下载以及面向系统管理员的多平台预设请求头（`bili` / `douyin` / `其他`）资源爬取能力。

---

## 一、核心技术栈

- **前端工程 (`frontend/`)**：Next.js 14.2.15 (App Router) + React 18.3.1 + TypeScript 5 + Tailwind CSS 3.4 + Lucide Icons
- **后端工程 (`backend/`)**：Python 3.11+ + FastAPI + SQLAlchemy 2.0 + Pydantic v2 + Uvicorn
- **数据库与平滑升级**：默认 `SQLite 3 (WAL 模式)`（`backend/data/web_vision.db`），预留 `PostgreSQL 15+` 零代码改动无缝切换接口
- **网络安全基线**：全量落地防 XSS、防 CSRF（Double-Submit Cookie + Origin/Referer 白名单）、防 SQL 注入（100% SQLAlchemy ORM 参数化）、接口限流（429）、敏感数据加密与日志脱敏、防越权访问（IDOR / RBAC / SSRF）

---

## 二、工程目录结构

```text
d:/web/
├── .gitignore                 # Git 安全忽略规则（严禁提交真实 .env、数据库与运行时存储文件）
├── .env.example               # 根目录环境变量说明模板
├── README.md                  # 项目总体说明与快速启动指南
├── start_dev.ps1              # Windows 本地一键环境自检与前后端启动脚本
├── docs/                      # 权威基线与交付文档目录
│   ├── PRD.md                 # 需求规格说明书
│   ├── ARCHITECTURE.md        # 系统架构、技术选型与目录设计文档
│   └── API_CONTRACT.md        # 标准化 RESTful API 接口契约
├── frontend/                  # Next.js 前端工程（默认端口 3000）
└── backend/                   # FastAPI 四层架构后端工程（默认端口 8000）
```

---

## 三、Windows 本地快速启动

### 1. 一键启动（推荐）

在工作区根目录打开 PowerShell 执行：

```powershell
.\start_dev.ps1
```

脚本将自动检测本地 Python 与 Node.js 环境，按需从 `.env.example` 初始化本地 `.env` 配置文件、准备依赖并启动前后端开发服务：

- **前端访问地址**：`http://localhost:3000`
- **后端 API 地址**：`http://localhost:8000`
- **Swagger 在线文档**：`http://localhost:8000/docs`

### 2. 手动分步启动

#### 后端服务 (`Port 8000`)

```powershell
cd backend
Copy-Item .env.example .env
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

#### 前端服务 (`Port 3000`)

```powershell
cd frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

---

## 四、SQLite 无缝切换至 PostgreSQL 指南

系统底层通过统一的 `DatabaseSessionManager` 与跨方言 SQLAlchemy 2.0 ORM 构建，无需改动任何业务代码即可切换至 PostgreSQL：

1. 创建目标 PostgreSQL 数据库（如 `web_vision`）。
2. 编辑 `backend/.env`，将 `DATABASE_URL` 替换为 PostgreSQL 连接串：
   ```env
   DATABASE_URL=postgresql+psycopg://postgres:your_password@localhost:5432/web_vision
   ```
3. 重启后端服务，系统将自动使用连接池初始化表结构与幂等管理员账号。

---

## 五、核心基线文档索引

- [需求规格说明书 (PRD)](docs/PRD.md)
- [系统架构设计文档 (ARCHITECTURE)](docs/ARCHITECTURE.md)
- [标准化 API 接口契约 (API_CONTRACT)](docs/API_CONTRACT.md)
