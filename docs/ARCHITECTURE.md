# 【架构师】Web Vision 多媒体资源私享与聚合平台 — 系统架构、技术选型与目录设计文档

> [!IMPORTANT]
> **文档版本**：v1.0（Phase 2 架构设计定稿）  
> **对齐基线**：《Web Vision 需求规格说明书 (PRD) v1.0》  
> **当前门禁状态**：Phase 2 强制暂停人工确认节点（工作区 `d:\web` 尚未写入任何代码或初始化 Git）  
> **目标远程仓库**：https://github.com/zeros-Ctrl/web_vision

---

## 一、系统总体架构与技术选型拍板 (Architecture & Tech Stack Decisions)

### 1.1 总体架构拓扑

系统采用 **前后端分离 + 同源网关代理协同 + 四层领域解耦 + 双数据库方言自适应** 的现代全栈架构，完美运行于 Windows 本地 `Localhost` 环境，兼顾公开浏览首屏速度、任意路由 `F5` 刷新零 `404`、最高 `500MB` 大媒体流式秒开播放，以及从轻量 `SQLite` 到生产级 `PostgreSQL` 的一行配置无缝升级。

```mermaid
flowchart TD
    Browser["Browser Client (Desktop / Mobile Glassmorphism UI)"]

    subgraph FE_Layer["Frontend Service: Next.js App Router (http://localhost:3000)"]
        NextRouter["App Router (SSR + Dynamic Client Hydration / F5 Zero-404)"]
        UIViews["Feature Views & Stateless Glass Components (15%~30% Opacity)"]
        CustomHooks["Composable Hooks (useAuth / useTopErrorBanner / useUploadProgress)"]
        ApiLayer["API Intermediate Layer (src/api/* + CSRF & Error Adapter)"]
        NextProxy["Next.js Same-Origin Rewrite Proxy (/api/* -> 127.0.0.1:8000/api/*)"]
    end

    subgraph BE_Layer["Backend Service: Python FastAPI (http://localhost:8000)"]
        Middlewares["Security Middlewares (CSP / CORS / CSRF / RateLimit / LogMasking / ExceptionHandler)"]
        Controllers["Controller Layer (Auth / Profile / Resource / AdminResource / AdminCrawler / Health)"]
        Services["Service Layer (RBAC / FileValidation / Streaming / Multi-Source Crawler)"]
        Ports["Domain Abstract Ports (Repository / Storage / Hasher / Extractor / SsrfGuard)"]
        Repos["Repository Layer (SQLAlchemy 2.0 Parameterized ORM)"]
        Adapters["Infrastructure Adapters (DatabaseSessionManager / LocalStorage / httpx + yt-dlp + BS4)"]
    end

    subgraph Data_Storage["Persistence & Controlled Local Storage"]
        SQLiteDB[("SQLite 3 WAL (Default: backend/data/web_vision.db)")]
        PostgresDB[("PostgreSQL 15+ (Zero-Code-Change Switch via DATABASE_URL)")]
        FileStore[("Controlled File Storage (backend/storage/avatars, covers, resources, temp_crawl)")]
    end

    Browser --> NextRouter
    NextRouter --> UIViews
    UIViews --> CustomHooks
    CustomHooks --> ApiLayer
    ApiLayer --> NextProxy
    NextProxy --> Middlewares
    Browser -. "Direct Large Upload / Swagger (/docs)" .-> Middlewares
    Middlewares --> Controllers
    Controllers --> Services
    Services --> Ports
    Ports --> Repos
    Ports --> Adapters
    Repos --> SQLiteDB
    Repos -. "Switch .env DATABASE_URL" .-> PostgresDB
    Adapters --> FileStore
```

---

### 1.2 核心技术选型拍板清单与决策依据

| 技术层级 | 最终锁定选型 | 核心决策依据与场景契合度 |
| :--- | :--- | :--- |
| **前端核心框架** | **Next.js 14+ (App Router) + React 18 + TypeScript 5** | 1. **任意路由刷新零 404**：依托文件系统路由与服务端/客户端协同水合，无论在首页、各分区筛选页、`/resources/[id]` 详情查看页还是 `/profile` 按下 `F5`，均完整保留 `base_url`、路径与查询参数；2. **首屏速度与 SEO**：公开分区列表支持服务端渲染与动态 `Metadata` 输出；3. **同源安全内嵌**：内置 `rewrites` 代理使 `/api/v1/resources/{id}/stream` 在浏览器侧严格同源，完美兼容 `X-Frame-Options: SAMEORIGIN` 在线 PDF 阅读器与 `SameSite=Lax` Cookie。 |
| **前端视觉与交互** | **Tailwind CSS 3.4 + Lucide Icons** | 精准定制 `15%~30%` 低不透明度磨砂玻璃（`bg-white/15 ~ bg-slate-900/25` + `backdrop-blur-md` + `border-white/25`），将用户指定背景插画 [media_1796207778804_652d0594.jpg](file:///C:/Users/LENOVO/.gemini/antigravity/brain/b52578b8-ff93-4ad3-a715-e25661a6b204/.user_uploaded/media_1796207778804_652d0594.jpg) 静态内置于 `frontend/public/images/bg-main.jpg`，通过自适应对比度文字阴影保障白云亮部与深海蓝暗部全屏清晰可读。 |
| **前端内容安全渲染** | **`react-markdown` + `remark-gfm` + `rehype-sanitize` + `DOMPurify`** | 小说区 `.md` / `.txt` 渲染强制经过严格 HTML 白名单净化，彻底剥离 `<script>`、`<iframe>`、`onerror`、`javascript:` 等危险节点与属性；PDF 采用同源受控内嵌阅读器支持分页与缩放。 |
| **后端核心框架** | **Python 3.11+ / FastAPI + Pydantic v2 + Uvicorn** | 高性能异步 I/O 原生契合大媒体文件 `206 Partial Content` 分片流式响应与外部资源并发抓取；Pydantic v2 提供强类型入参校验与 DTO 脱敏裁剪，自动生成标准 OpenAPI 3.1 文档。 |
| **数据库与平滑升级** | **默认 `SQLite 3 (WAL 模式)` + 预留 `PostgreSQL 15+` (`SQLAlchemy 2.0`)** | 1. **本地零外部守护进程开箱即用**：SQLite 数据库存储于 `backend/data/web_vision.db`，启用 `WAL` 并发日志与外键约束，100% 真实持久化、零假数据占位；2. **零改代码切换 PostgreSQL**：通过 `DatabaseSessionManager` 统一解析 `.env` 的 `DATABASE_URL`，ORM 全量使用跨方言标准类型，切换至 `postgresql+psycopg://...` 时无需改动一行代码。 |
| **API 通信范式** | **标准化 RESTful API** | 语义清晰、天然契合浏览器原生音视频流式 `Range` 请求、图片/PDF 静态缓存、`multipart/form-data` 实时进度大文件上传及 `Content-Disposition: attachment` 本地文件导出下载。 |
| **多源爬取与防 SSRF** | **`httpx` + `yt-dlp` + `BeautifulSoup4` + 自研 `SsrfGuardAdapter`** | 支持直链流式抓取、`bili` / `douyin` 平台预设请求头与可选 Cookie 视频/音频/图片提取，以及通用网页小说正文清洗转 `.txt` / `.md`；底层强制解析目标 DNS IP 拦截全部内网与回环网段。 |
| **认证、加密与限流** | **`bcrypt` + `PyJWT` (`HttpOnly` Cookie) + Double-Submit CSRF + 内存滑动窗口限流器** | 零外部 Redis 依赖即可在 Windows 本地真实执行精细化 IP/路由限流（`429`），同时通过 `RateLimiterPort` 预留分布式 Redis 限流扩展口。 |

---

## 二、六大设计原则（SOLID + OOP）代码级硬性落地机制

本项目拒绝概念化空谈，将六大设计原则硬性固化为以下具体模块、接口与调用约束：

### 2.1 开放封闭原则 (OCP — Open/Closed Principle)
> **准则**：对扩展开放，对核心调度代码修改封闭；新增平台预设、文件分区或抓取解析器时，严禁修改主流程 `if/elif/else`。

- **后端落地机制 1 — 爬取请求头预设策略注册表 (`HeaderPresetRegistry`)**：
  在 `backend/app/adapters/crawler/header_presets.py` 定义抽象基类 `HeaderPresetStrategy`，内置注册 `BiliHeaderPreset`（`bili`）、`DouyinHeaderPreset`（`douyin`）、`OtherCustomHeaderPreset`（`other`）。每个策略类自治管理：① 标准防盗链请求头生成（`User-Agent`、`Referer`、`Origin`）；② 平台生态域名白名单校验（如选 `bili` 仅放行 `bilibili.com` / `b23.tv` / `hdslb.com` / `bilivideo.com` 生态域名，不匹配直接抛出 `CrawlerHeaderError`）；③ 选填 `Cookie` 内存拼装。后续扩展新平台仅需新增策略子类并添加 `@HeaderPresetRegistry.register("new_platform")` 装饰器，`CrawlerAdminService` 零改动。
- **后端落地机制 2 — 资源抓取提取器责任链 (`ResourceExtractorRegistry`)**：
  在 `backend/app/adapters/crawler/extractors/` 将抓取能力拆分为 `DirectStreamExtractor`（媒体/图片/文档直链抓取）、`YtDlpMediaExtractor`（B站/抖音分享页音视频解析）、`WebNovelArticleExtractor`（网页正文提取生成 `.txt`/`.md`），按优先级注册调度。
- **前后端协同落地 3 — 分区元数据与文件魔数校验注册表 (`CategoryValidatorRegistry` / `CATEGORY_META_REGISTRY`)**：
  后端 `backend/app/adapters/security/file_validator.py` 以声明式策略表维护 `video`、`music`、`image`、`novel` 允许的扩展名、标准 MIME 映射与文件头 Magic Bytes 签名校验器；前端 `frontend/src/constants/categories.ts` 同步维护分区元数据与查看器映射表，由 `<ResourceViewerDispatcher />` 动态渲染对应查看器。

### 2.2 依赖倒置原则 (DIP — Dependency Inversion Principle)
> **准则**：高层业务 Service 不直接实例化或耦合底层 SQLAlchemy Session、本地文件系统或第三方爬虫库，二者共同依赖抽象接口（Port）。

- **后端落地机制**：
  在 `backend/app/domain/ports/` 中通过 Python `Protocol` / `ABC` 定义六大抽象端口：
  1. `UserRepositoryPort` & `ResourceRepositoryPort` & `CrawlArtifactRepositoryPort`（数据持久化抽象）
  2. `FileStoragePort`（受控文件保存、分片字节流读取、安全删除抽象）
  3. `PasswordHasherPort` & `TokenProviderPort`（密码加盐哈希与 JWT 签发验签抽象）
  4. `SsrfGuardPort` & `CrawlerExtractorPort`（防 SSRF 网络守卫与外部资源提取抽象）
  5. `RateLimiterPort`（接口限流器抽象）
  所有高层业务类（`AuthService`、`ProfileService`、`ResourceQueryService`、`ResourceAdminService`、`CrawlerAdminService`）仅面向上述抽象 Port 编程，由 `backend/app/core/container.py` 结合 FastAPI `Depends` 完成依赖注入组装。
- **前端落地机制**：
  UI 组件与业务 Hooks 仅依赖 `frontend/src/api/` 暴露的 TypeScript 领域接口契约与标准错误对象 `AppApiError`，底层通信适配器 `httpClient.ts`（`fetch` 与带进度回调的 `XMLHttpRequest`）对上层完全透明。

### 2.3 里氏替换原则 (LSP — Liskov Substitution Principle)
> **准则**：所有接口实现类与二次封装 UI 组件必须严格遵守基类/契约的输入前置条件、输出后置条件与异常模型，任意替换不破坏系统正确性。

- **后端落地机制**：
  1. **双数据库引擎透明替换**：`DatabaseSessionManager` 屏蔽 SQLite（`check_same_thread=False` + `WAL`）与 PostgreSQL（连接池 `pool_size` / `pool_pre_ping`）底层差异，向上层 Repository 暴露行为与事务语义 100% 一致的 `Session` 上下文。
  2. **爬取提取器契约一致性**：所有 `BaseResourceExtractor` 子类成功时必须返回结构完备的 `ExtractedArtifact`（含真实扩展名、通过校验的 MIME、字节大小、受控临时文件路径），失败时必须抛出标准化的 `CrawlerDomainError` 子类（`CrawlerUrlError` / `CrawlerHeaderError` / `CrawlerServerError`），绝不返回空值或泄漏未分类第三方异常。
- **前端落地机制**：
  1. 通用玻璃态组件（`<GlassPanel />`、`<GlassTriggerBox />`、`<GlassModal />`、`<GlassInput />`）完整继承对应原生 HTML 元素的 `React.ComponentPropsWithoutRef` 与 `ref` 转发，可在任意 DOM 树位置安全替换原生容器。
  2. 四大查看器组件统一遵守 `ViewerComponentProps`（接收统一的 `ResourceDetail` 数据模型与导出/管理回调），在详情页 `<ResourceViewerDispatcher />` 中无缝多态切换。

### 2.4 接口隔离原则 (ISP — Interface Segregation Principle)
> **准则**：严禁“万能上帝类（God Service）”与“臃肿大 Props”，按职责与角色边界做最小粒度拆分。

- **后端落地机制**：
  - **读写与角色隔离拆分 Service**：将资源业务拆分为公开只读的 `ResourceQueryService`（列表、详情、Range 流、文本转码、本地导出）与管理员专属写操作的 `ResourceAdminService`（上传、重命名、物理删除），以及独立隔离的 `CrawlerAdminService`、`AuthService`、`ProfileService`。
  - **DTO 最小字段隔离**：列表接口仅返回轻量 `ResourceCardDTO`；详情接口返回含 `prev_id / next_id` 的 `ResourceDetailDTO`；用户会话与个人中心严格使用脱敏 `UserProfileDTO`（物理隔离 `password_hash`、`storage_key` 磁盘路径）。
- **前端落地机制**：
  - `src/api/` 拆分为 `authApi.ts`、`profileApi.ts`、`resourceApi.ts`、`adminResourceApi.ts`、`crawlerApi.ts` 五个高内聚模块；
  - 个人中心右侧工作区拆分为互不耦合的三个独立面板组件：`<ProfileInfoPanel />`（全登录用户加载）、`<ResourceUploadPanel />` 与 `<ResourceCrawlerPanel />`（仅 `role === 'admin'` 按需挂载渲染）。

### 2.5 迪米特原则 (LoD — Law of Demeter / 严禁跨层调用)
> **准则**：严格单向分层依赖，每层仅与直接下层通信，**严禁任何跨层穿透调用**。

- **前端单向调用铁律**：
  `Page / Feature 组件 (src/app & src/features)` -> `业务 Hooks (src/hooks)` -> `API 领域中间层 (src/api/*Api.ts)` -> `底层请求适配器 (src/api/httpClient.ts)`。
  - **代码审查红线**：严禁在任何 `.tsx` 组件中直接出现 `fetch(`、`new XMLHttpRequest(`、硬编码 `localhost:8000` 或手动拼接 `document.cookie`。
- **后端四层单向调用铁律**：
  `Controller (app/controllers/)` -> `Service (app/services/)` -> `Repository / Adapter (app/repositories/ & app/adapters/)` -> `ORM Models / FileSystem / Network`。
  - **代码审查红线**：Controller 层严禁导入 `sqlalchemy.orm.Session` 执行查询、严禁直接调用 `os.remove` / `open` / `httpx`；Repository 层严禁处理 HTTP 状态码或权限逻辑。

### 2.6 合成复用原则 (CRP — Composite Reuse Principle)
> **准则**：优先通过依赖注入组合、中间件管道与 React Custom Hooks 组合复用能力，严禁超过 2 层的类继承树。

- **后端落地机制**：
  - `CrawlerAdminService` 通过组合注入 `SsrfGuardAdapter + HeaderPresetRegistry + ResourceExtractorRegistry + FileValidatorAdapter + LocalStorageAdapter + ResourceRepository + CrawlArtifactRepository` 完成端到端爬取流水线；
  - 鉴权、管理员 RBAC 守卫、CSRF 校验、IP 限流全部封装为独立可组合的 FastAPI 依赖函数（`Depends(verify_csrf)`、`Depends(require_admin)`、`Depends(rate_limit(...))`），按路由灵活拼装。
- **前端落地机制**：
  - 通过 `useAuth()`、`useTopErrorBanner()`、`useGlassModal()`、`useDebouncedSearch()`、`useUploadProgress()` 等原子 Hooks 组合构建复杂交互；
  - 通过 `<GlassPanel opacity="low">` 组合包裹任意内容实现统一的 `15%~30%` 微磨砂玻璃视觉，零继承耦合。

---

## 三、数据模型与 PostgreSQL 无缝升级架构设计

### 3.1 核心实体关系图 (ER Diagram)

```mermaid
erDiagram
    USERS ||--o{ RESOURCES : "uploads / archives"
    USERS ||--o{ CRAWL_ARTIFACTS : "triggers crawl"

    USERS {
        int id PK
        string username UK "3~20 chars, unique"
        string password_hash "bcrypt salted hash"
        string role "user | admin"
        string avatar_key "nullable relative path"
        string avatar_mime "nullable image mime"
        string bio "max 30 chars"
        json address_tags "static string array"
        datetime created_at "UTC timezone=True"
        datetime updated_at "UTC timezone=True"
    }

    RESOURCES {
        int id PK
        string title "1~200 chars display name"
        string category "video | music | image | novel"
        string file_ext ".mp4 / .mp3 / .png / .md / .pdf ..."
        string mime_type "safe mapped MIME"
        bigint file_size "bytes <= 500MB"
        string storage_key UK "relative path under storage/"
        string cover_key "nullable custom cover path"
        string source_type "seed | upload | crawl"
        string source_platform "nullable: bili | douyin | other"
        int uploader_id FK "nullable -> users.id"
        datetime created_at "indexed DESC"
        datetime updated_at "UTC timezone=True"
    }

    CRAWL_ARTIFACTS {
        string token PK "64-char secure download token"
        int admin_id FK "-> users.id"
        string filename "original/custom download filename"
        string mime_type "safe mapped MIME"
        bigint file_size "bytes"
        string storage_key "relative path in temp_crawl or resources"
        boolean is_ephemeral "true if save_to_station=false"
        datetime expires_at "TTL 10 minutes"
        datetime created_at "UTC timezone=True"
    }
```

### 3.2 SQLite 默认运行与 PostgreSQL 零改代码切换机制

在 `backend/app/adapters/db/session_manager.py` 中封装统一 `DatabaseSessionManager`：
1. **方言自适应引擎初始化**：
   - 当 `DATABASE_URL` 以 `sqlite:///` 开头时（默认 `sqlite:///./data/web_vision.db`）：自动创建父目录、配置 `connect_args={"check_same_thread": False}`，并注册 `connect` 事件执行 `PRAGMA journal_mode=WAL;`、`PRAGMA synchronous=NORMAL;` 与 `PRAGMA foreign_keys=ON;`。
   - 当 `DATABASE_URL` 以 `postgresql://` 或 `postgresql+psycopg://` 开头时：自动启用生产连接池配置 `pool_size=10, max_overflow=20, pool_pre_ping=True, pool_recycle=1800`。
2. **100% 跨方言 ORM 约束**：
   - 统一采用 SQLAlchemy 2.0 标准类型：`Integer`（自增主键）、`BigInteger`（文件字节大小）、`String(N)`、`Text`、`Boolean`、`JSON`、`DateTime(timezone=True)`；
   - 模糊搜索统一采用参数化 `Resource.title.ilike(...)` 并转义 `%` / `_` 通配符，严禁任何 SQLite 专有裸 SQL 函数；
   - 用户日后升级 PostgreSQL 时，**无需修改任何业务代码**，仅需修改 `.env` 中的 `DATABASE_URL` 重启服务，启动器自动完成建表与幂等管理员初始化。

---

## 四、全套 6 项网络安全基线架构落地设计

| 安全基线项 | 前端防线落地 | 后端防线落地 |
| :--- | :--- | :--- |
| **1. 防 XSS** | React JSX 默认转义；小说区 `.md`/`.txt` 强制经 `rehype-sanitize` + `DOMPurify` 严格白名单清洗，拦截 `<script>`、`<iframe>`、`onerror`、`javascript:` | 全局注入 `CSP`、`X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`；上传与爬取文件强制执行**扩展名白名单 + 文件头 Magic Bytes 双重校验**，拒绝伪装成图片/文档的 HTML/SVG 脚本 |
| **2. 防 CSRF** | `httpClient.ts` 对所有 `POST/PUT/PATCH/DELETE` 自动读取同源 `wv_csrf_token` 并注入 `X-CSRF-Token` 请求头 | 会话 Cookie 强制 `HttpOnly + SameSite=Lax`；`CsrfProtectionMiddleware` 对所有写请求强制执行 **Double-Submit Token 恒定时间比对 + `Origin/Referer` 来源白名单双重校验** |
| **3. 防 SQL 注入** | 输入长度与字符集前置约束 | 100% 通过 `SQLAlchemy 2.0 ORM` 参数化绑定执行，代码库严禁任何字符串格式化拼接 SQL |
| **4. 接口限流** | 捕获 `429` 状态码，在页面正顶端弹出透明底框红字友好提示冷却等待 | `SlidingWindowRateLimiter` 按 IP + 路由精细限流：注册 `5次/分`、登录 `8次/分`、爬取 `10次/分`、上传 `15次/分`、导出 `30次/分`，超限返回 `429` 及 `Retry-After` |
| **5. 敏感数据加密与日志脱敏** | 前端不缓存明文密码，爬取选填 `Cookie` 提交后不写入 `localStorage` | 密码使用 `bcrypt`（12 rounds）强单向加盐哈希；所有密钥与初始管理员账密均置于 `.env`（仅提交 `.env.example`）；`LogMaskingMiddleware` 自动使用正则脱敏日志中的 `password`、`cookie`、`token`、`authorization` 字段；爬取 `Cookie` 仅驻留单次请求内存 |
| **6. 防越权（IDOR / RBAC / SSRF）** | 路由守卫 + 按 `user.role` 条件渲染个人中心左侧菜单项 | **防 IDOR**：`/api/v1/profile/me*` 仅绑定 `current_user.id`；**防垂直越权**：`/api/v1/admin/*` 路由层强制 `require_admin`（普通用户返 `403`）；**防 SSRF**：`SsrfGuardAdapter` 在发起请求及每次重定向前解析全部 IPv4/IPv6 地址，严格拦截内网与保留地址（统一映射为顶端红字 `URL 错误`） |

---

## 五、前后端工程目录结构规划 (Project Directory Blueprint)

```text
d:/web/
├── .gitignore                        # 严格忽略 .env、*.db、storage/运行时文件、node_modules/、.next/、.venv/
├── .env.example                      # 根目录环境变量说明模板（零真实密钥）
├── README.md                         # 本地一键部署手册、默认配置说明、SQLite 无缝切换 PostgreSQL 实操指南
├── start_dev.ps1                     # Windows PowerShell 本地前后端一键环境自检与并行启动脚本
├── docs/
│   ├── PRD.md                        # 已确认的需求规格说明书
│   ├── ARCHITECTURE.md               # 系统架构、技术选型与目录设计文档
│   ├── API_CONTRACT.md               # 标准化 RESTful API 接口契约文档
│   ├── QA_REPORT.md                  # QA 联调与合规测试报告（Phase 4 产出）
│   ├── ACCEPTANCE_REPORT.md          # 运维双轨验收报告（Phase 5 产出）
│   └── DEPLOY_MANUAL.md              # 环境配置与部署运行手册（Phase 5 产出）
│
├── frontend/                         # Next.js (App Router) + React + TypeScript + Tailwind CSS (Port 3000)
│   ├── .env.example
│   ├── next.config.mjs               # 同源 API Rewrite 代理 (/api/* -> 127.0.0.1:8000/api/*) 与安全响应头配置
│   ├── package.json
│   ├── tailwind.config.ts            # Glassmorphism 15%~30% 透明度令牌、柔和文字阴影与响应式断点配置
│   ├── tsconfig.json
│   ├── public/
│   │   └── images/
│   │       ├── bg-main.jpg           # 内置拷贝的用户指定全局高清插画背景图
│   │       └── default-covers/       # 视频/音乐/小说默认极简半透明封面与默认头像
│   └── src/
│       ├── app/                      # Next.js App Router 路由层（任意路由 F5 刷新零 404）
│       ├── features/                 # 领域业务视图模块（gallery / viewers / profile）
│       ├── components/               # 通用纯展示无状态组件库（glass / layout / feedback）
│       ├── hooks/                    # 可组合业务 Hooks（useAuth / useTopErrorBanner / useUploadProgress）
│       ├── api/                      # 唯一后端通信与适配中间层（httpClient / authApi / profileApi / resourceApi / adminResourceApi / crawlerApi）
│       └── constants/
│           └── categories.ts         # 四大分区扩展名白名单、图标与路由常量注册表 (OCP)
│
└── backend/                          # Python FastAPI 四层标准架构工程 (Port 8000)
    ├── .env.example
    ├── requirements.txt
    ├── data/                         # SQLite 数据库运行目录 (.gitignore 忽略 *.db)
    ├── storage/                      # 受控本地物理文件存储根目录 (avatars / covers / resources / temp_crawl)
    ├── app/
    │   ├── main.py
    │   ├── core/                     # config / container / exceptions / middlewares
    │   ├── domain/                   # enums / ports (DIP 抽象接口)
    │   ├── models/                   # SQLAlchemy 2.0 跨方言 ORM 实体 (User / Resource / CrawlArtifact)
    │   ├── schemas/                  # Pydantic v2 入参校验与脱敏出参 DTO
    │   ├── controllers/              # Controller 路由层（严禁直连 DB 或文件系统）
    │   ├── services/                 # Service 核心业务逻辑编排层
    │   ├── repositories/             # Repository 数据访问实现层（100% ORM 参数化查询）
    │   └── adapters/                 # db / storage / security / crawler 基础设施适配层
    └── tests/                        # 自动化单元、集成与 6 项网络安全专项测试套件
```