# 【架构师】Web Vision 多媒体资源私享与聚合平台 — 标准化 API 接口契约

> [!IMPORTANT]
> **文档版本**：v1.0（Phase 2 架构与契约基线）  
> **服务基准地址（后端直连）**：`http://localhost:8000`  
> **前端同源代理基准地址**：`http://localhost:3000/api/v1`（由 Next.js `rewrites` 转发至 `http://127.0.0.1:8000/api/v1`，同时兼容后端 CORS 白名单跨域直连）  
> **在线交互文档**：`http://localhost:8000/docs`（Swagger UI）与 `http://localhost:8000/openapi.json`  
> **数据序列化规范**：统一 UTF-8 JSON，字段命名统一采用 `snake_case`，时间格式统一采用 ISO-8601 UTC 字符串

---

## 一、全局通信协议规范 (Global Protocol Standards)

### 1.1 统一 JSON 响应信封结构 (Standard Response Envelope)

除二进制文件流接口（音视频/PDF 流式传输 `/stream`、封面读取 `/cover`、文件下载导出 `/export` 及爬取文件领取 `/downloads/{token}`）外，所有接口 100% 返回如下统一 JSON 响应结构：

```json
{
  "code": "OK",
  "message": "操作成功",
  "error_category": null,
  "data": {},
  "request_id": "req_8f92c1e4b7a04d21"
}
```

| 字段名 | 类型 | 必返 | 说明 |
| :--- | :--- | :---: | :--- |
| `code` | `string` | 是 | 业务状态码。成功固定为 `"OK"`；失败为语义化大写枚举码 |
| `message` | `string` | 是 | 面向用户的脱敏提示文案。失败时直接驱动前端**页面正上方顶端透明底框 + 红色字体**提示条（严禁包含堆栈、SQL 语句或服务器磁盘绝对路径） |
| `error_category` | `string \| null` | 是 | 错误分类标识。成功时为 `null`；爬取接口失败时必为 `"URL_ERROR"`、`"HEADER_ERROR"`、`"SERVER_ERROR"` 之一；常规错误对应 `"VALIDATION_ERROR"`、`"AUTH_ERROR"`、`"RATE_LIMIT_ERROR"`、`"SYSTEM_ERROR"` |
| `data` | `object \| array \| null` | 是 | 业务载荷数据体；错误响应时固定为 `null` |
| `request_id` | `string` | 是 | 服务端请求追踪唯一 ID（同时写入响应头 `X-Request-ID`，串联前后端与脱敏日志排障） |

---

### 1.2 统一分页请求与响应规范 (Pagination Standard)

- **分页查询参数（Query String）**：`page`（默认 `1`，`>= 1`）、`page_size`（默认 `12`，`1 ~ 50`）。
- **分页 `data` 标准结构**：

```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "page_size": 12,
    "total": 42,
    "total_pages": 4,
    "has_next": true,
    "has_prev": false
  }
}
```

---

### 1.3 身份鉴权、CSRF 双重防护与安全响应头规范

1. **会话凭证（Session Cookie + Bearer 兼容）**：
   - 登录或注册成功后签发 `wv_access_token` Cookie（`HttpOnly; SameSite=Lax; Path=/; Max-Age=86400`），载荷含 `sub`、`role`（`"user"` 或 `"admin"`）、`iat`、`exp`、`jti`；同时支持 `Authorization: Bearer <jwt_token>` 兼容调试与自动化测试。
2. **防 CSRF 写操作强制契约（Double-Submit Cookie + Origin/Referer 白名单）**：
   - 前端在发起任意 `POST / PUT / PATCH / DELETE` 前，若本地尚无 `wv_csrf_token`，先调用 `GET /api/v1/auth/csrf` 种入 `wv_csrf_token`，并在请求头附带 `X-CSRF-Token: <wv_csrf_token>`；
   - 后端中间件强制比对 `Cookie[wv_csrf_token]` 与 `X-CSRF-Token`（`secrets.compare_digest`），并校验 `Origin / Referer` 命中 `ALLOWED_ORIGINS` 白名单，否则返回 `403 CSRF_VALIDATION_FAILED`。
3. **全局安全响应头**：
   - `X-Content-Type-Options: nosniff`、`X-Frame-Options: SAMEORIGIN`、`Referrer-Policy: strict-origin-when-cross-origin`、`Content-Security-Policy`。

---

### 1.4 全局 HTTP 状态码与业务错误码字典

| HTTP 状态码 | 业务 `code` | `error_category` | 触发场景与前端顶端红字框表现 |
| :---: | :--- | :--- | :--- |
| `200` / `201` | `OK` | `null` | 请求正常完成 / 资源创建成功 |
| `206` | *(二进制分片流)* | — | 音视频/PDF HTTP `Range` 分片字节流响应 |
| `400` | `BAD_REQUEST` | `VALIDATION_ERROR` | 请求语法错误、扩展名不支持或文件头 Magic Bytes 伪造不匹配 |
| `400` | `CRAWLER_URL_ERROR` | `URL_ERROR` | **爬取失败 - URL 错误**：消息固定以 `URL 错误：` 开头（空/非法 URL、非 http/https、防 SSRF 内网拦截、DNS 解析失败、上游 404/410） |
| `400` | `CRAWLER_HEADER_ERROR` | `HEADER_ERROR` | **爬取失败 - 请求头错误**：消息固定以 `请求头错误：` 开头（平台预设与目标域名不匹配、自定义 Header 语法非法、上游防盗链/缺有效 Cookie 返 401/403） |
| `401` | `AUTH_UNAUTHENTICATED` / `AUTH_INVALID_CREDENTIALS` | `AUTH_ERROR` | 未登录、凭证过期或登录账密错误 |
| `403` | `AUTH_FORBIDDEN` / `CSRF_VALIDATION_FAILED` | `AUTH_ERROR` | 垂直/水平越权拦截（如普通用户调用上传、爬取、重命名、删除接口）或 CSRF 校验失败 |
| `404` | `RESOURCE_NOT_FOUND` | `VALIDATION_ERROR` | 目标资源 ID 不存在 |
| `409` | `USERNAME_CONFLICT` | `VALIDATION_ERROR` | 用户名已被占用 |
| `413` | `PAYLOAD_TOO_LARGE` | `VALIDATION_ERROR` | 头像超过 `5MB`、封面超过 `10MB` 或主资源文件超过 `500MB` |
| `422` | `VALIDATION_FAILED` | `VALIDATION_ERROR` | 入参字段校验不通过（如签名超过 30 字、密码强度不足） |
| `429` | `RATE_LIMITED` | `RATE_LIMIT_ERROR` | 触发接口限流（含 `Retry-After` 响应头） |
| `502` | `CRAWLER_SERVER_ERROR` | `SERVER_ERROR` | **爬取失败 - 服务器错误**：消息固定以 `服务器错误：` 开头（上游 5xx、抓取超时、媒体流提取失败、类型不符或内部异常） |
| `500` | `INTERNAL_SERVER_ERROR` | `SYSTEM_ERROR` | 后端未预期异常（全量脱敏，严禁暴露内部堆栈） |

---

## 二、全量业务与运维接口契约详述

### 模块 A：系统健康检查接口 (`Health Check`)
- **`GET /api/health`** & **`GET /api/v1/health`**：公开幂等接口，返回 `status: "healthy"`、`database: {connected: true, dialect: "sqlite" | "postgresql"}`、`storage: {writable: true}` 及 UTC 时间戳（绝不暴露连接串或账密）。

---

### 模块 B：认证与会话安全接口 (`Auth` — `/api/v1/auth`)
1. **`GET /api/v1/auth/csrf`**：种入并返回 `csrf_token`。
2. **`POST /api/v1/auth/register`**：需 `X-CSRF-Token` | 限流 `5次/分/IP` | 入参 `{username, password, confirm_password}` | 角色强制固定为 `"user"`，返回 `201 Created` 并签发登录态。
3. **`POST /api/v1/auth/login`**：需 `X-CSRF-Token` | 限流 `8次/分/IP` | 入参 `{username, password}` | 成功签发 `HttpOnly` Cookie 并轮换 CSRF Token。
4. **`POST /api/v1/auth/logout`**：需 `X-CSRF-Token` | 幂等清除会话 Cookie。
5. **`GET /api/v1/auth/me`**：返回 `{authenticated: boolean, user: UserProfileDTO | null}`（未登录返回 `200 OK` 且 `authenticated: false`，杜绝首页控制台无意义 401 报错）。

---

### 模块 C：个人中心个人信息接口 (`Profile` — `/api/v1/profile`)
> **防水平越权（IDOR）硬性约束**：严禁客户端传 `user_id`，100% 从服务端已验签 JWT 提取 `current_user.id`。

1. **`GET /api/v1/profile/me`**：获取本人详细资料。
2. **`PUT /api/v1/profile/me`**：需登录 + `X-CSRF-Token` | 入参 `{username, bio (<=30字符), address_tags (静态字符串数组，不发起外部联网请求)}`。
3. **`POST /api/v1/profile/me/avatar`**：需登录 + `X-CSRF-Token` | `multipart/form-data` 字段 `avatar`（`.jpg/.jpeg/.png/.webp/.gif`，`<= 5MB`，Magic Bytes 校验）。
4. **`GET /api/v1/profile/me/avatar/export`**：需登录 | `Content-Disposition: attachment` 导出当前头像至本地电脑。
5. **`GET /api/v1/profile/avatars/{target}`**：公开只读图片流（用户 ID 或 `"default"`）。

---

### 模块 D：公开四大分区资源浏览、在线查看与本地导出接口 (`Resources` — `/api/v1/resources`)
1. **`GET /api/v1/resources`**：Query 参数 `category`（默认 `"video"`，可选 `"music" | "image" | "novel"`）、`q`、`page`、`page_size`，按 `created_at DESC, id DESC` 倒序返回卡片列表。
2. **`GET /api/v1/resources/{resource_id}`**：返回资源详情元数据（含同分区 `prev_id`、`next_id`、流地址、导出地址及小说文本地址）。
3. **`GET /api/v1/resources/{resource_id}/content`**：专供 `.txt` / `.md` 小说在线阅读器，自动探测 `UTF-8 / GB18030(GBK)` 解码为标准 UTF-8 返回 `{id, title, format, encoding_detected, content}`。
4. **`GET /api/v1/resources/{resource_id}/stream`**：支持 `Range: bytes=start-end` 分片请求返回 **`206 Partial Content`**（音视频流式拖动与同源 PDF 在线预览）。
5. **`GET /api/v1/resources/{resource_id}/cover`**：返回自定义封面、图片区原图或对应分区极简默认封面。
6. **`GET /api/v1/resources/{resource_id}/export`**：限流 `30次/分/IP`，通过 `Content-Disposition: attachment; filename*=UTF-8''...` 将原文件导出至用户电脑本地。

---

### 模块 E：系统管理员独享 — 资源上传与分区管理接口 (`Admin Resources` — `/api/v1/admin/resources`)
> **强制 `admin` 校验**：未登录返 `401`，普通用户调用一律返 **`403 AUTH_FORBIDDEN`**。

1. **`POST /api/v1/admin/resources/upload`**：仅 `admin` + `X-CSRF-Token` | 限流 `15次/分/IP` | `multipart/form-data`：`category`（必选）、`file`（必选，`<= 500MB`，扩展名白名单 + Magic Bytes 双重校验）、`title`（可选）、`cover`（可选，`<= 10MB`）| 成功返 `201 Created`。
2. **`PATCH /api/v1/admin/resources/{resource_id}`**：仅 `admin` + `X-CSRF-Token` | JSON `{title}` 重命名展示名称。
3. **`DELETE /api/v1/admin/resources/{resource_id}`**：仅 `admin` + `X-CSRF-Token` | 数据库事务删除记录并安全清理受控 `storage/` 下物理文件与封面。

---

### 模块 F：系统管理员独享 — 多源预设请求头资源爬取接口 (`Admin Crawler` — `/api/v1/admin/crawler`)
> **强制安全红线**：仅 `admin` 可用；选填 `cookie` 仅驻留单次请求内存（严禁落盘或写日志）；发起请求与每次重定向前强制经 `SsrfGuardAdapter` 拦截全部内网/回环地址。

1. **`POST /api/v1/admin/crawler/execute`**：
   - 入参：`{category, header_preset ("bili" | "douyin" | "other"), url, cookie?, custom_headers?, save_to_station (默认 true), custom_title?}`
   - 成功（`200 OK`）：返回 `{download_token, download_url, filename, file_size, mime_type, saved_to_station, resource}`，前端收到后自动触发本地浏览器下载保存。
   - 失败（精准三级分类，驱动页面正顶端透明底框红字提示条）：
     - `400 CRAWLER_URL_ERROR` (`URL_ERROR`)：`message` 以 `"URL 错误："` 开头；
     - `400 CRAWLER_HEADER_ERROR` (`HEADER_ERROR`)：`message` 以 `"请求头错误："` 开头；
     - `502 CRAWLER_SERVER_ERROR` (`SERVER_ERROR`)：`message` 以 `"服务器错误："` 开头。
2. **`GET /api/v1/admin/crawler/downloads/{download_token}`**：仅 `admin` | 二进制流下载至管理员本地电脑；若未勾选同步入库（`is_ephemeral == true`），传输完成后后台自动清理临时文件与令牌。