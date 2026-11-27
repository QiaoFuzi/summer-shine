# 晴夏知识库 · Summer Shine Wiki

一个可登录、可按权限协作的在线 Markdown 知识库。支持账号审批与冻结、用户管理、五档权限、圈子协作与解散、文档集装订、Markdown 批量导入、版本历史、全文搜索、匿名分享与访问存档、PDF 导出、图片粘贴上传、字体/缩放偏好，以及文档锁定。

技术栈：Next.js 16（App Router）+ React 19 + TypeScript + Tailwind CSS 4 + SQLite（`better-sqlite3`）+ Puppeteer（PDF）+ Fontsource（内置开源字体）。

---

## 快速开始

```bash
npm install
npm run dev
# 打开 http://localhost:3000
```

生产模式：

```bash
npm run build
npm run start
```

首次启动会自动创建 `data/wiki.db`、写入**唯一的系统管理员账号**，并建立一个**全站公开的默认文档库**（含两篇指南文档）；不包含任何演示圈子、分享或临时测试账号。旧库启动时会自动补齐文档集、账号审批、冻结、锁定等新增字段，并幂等补充默认文档库。

数据库、上传图片和自定义字体都在 `data/` 下，已在 `.gitignore` 中排除。

### 默认管理员

| 账号 | 密码 | 身份 |
| --- | --- | --- |
| `admin` | `admin1234` | 系统管理员，拥有全部功能，包括用户管理与文档锁定 |

登录页字段为「邮箱 / 账号」，可直接输入 `admin`；普通用户仍使用邮箱注册和登录。管理员邮箱可通过 `SYSTEM_ADMIN_EMAIL` 覆盖，初始密码固定为 `admin1234`，登录后可在「个人偏好 → 修改密码」中自行修改。

### 默认公开文档库

系统管理员还会自动创建一个全站公开文档集「晴夏知识库使用指南」，其中包含两篇 `site_view` 文档：

| 文档 | 内容 |
| --- | --- |
| 晴夏知识库使用说明 | 登录/审批/冻结、页面导览、五档权限、文档与文档集、圈子、分享、锁定和常见问题 |
| Markdown 语法支持示例 | GFM 标题/列表/任务列表/表格/引用/链接/图片/代码块高亮等示例，以及不支持项与安全限制 |

两篇文档对所有登录用户可见，包括待审批和已冻结账号；只有文档所有者（系统管理员）可以编辑或删除。初始化是一次性的：已写入 `system_seeds` 标记后，即使管理员手动删除默认文档，重启也不会再次创建。

### 环境变量

| 变量 | 作用 | 默认值 |
| --- | --- | --- |
| `SYSTEM_ADMIN_EMAIL` | 首次初始化时指定的系统管理员账号 | `admin` |
| `CHROME_PATH` | PDF 导出使用的 Chromium 可执行文件 | `/usr/bin/chromium` |
| `NODE_ENV` | Next.js 标准环境变量；生产时会话 Cookie 带 `Secure` | — |

---

## 完整需求清单（均已实现）

### R1 · 认证、审批与冻结

- 邮箱 + 密码注册，密码用 bcrypt 哈希；邮箱唯一且大小写不敏感。
- 登录支持邮箱或管理员账号 `admin`；会话存 SQLite，Cookie 为 `HttpOnly` + `SameSite`，生产环境为 `Secure`，有效期 30 天。
- 新注册账号状态为 `pending`，必须经系统管理员通过后才变为 `active`；也可拒绝（`rejected`）。
- 系统管理员可冻结/解冻任意普通账号。冻结独立于审批状态：**冻结后只能查看全站公开文档及其 PDF**，不能新建/编辑、搜索、加入圈子、创建分享或访问个人偏好。
- 不能冻结自己，也不能冻结系统管理员；解冻后原有权限立即恢复。
- 系统管理员由数据库 `is_system_admin` 标识；文档/文档集/圈子所有者不会自动获得账号审批权。
- 默认管理员为 `admin`；可用 `SYSTEM_ADMIN_EMAIL` 指定。旧库升级时已有账号保持原状态；若库中没有任何管理员，则提升指定账号或最早的用户。

### R2 · 用户管理与密码

- `/admin/users` 从「用户审批」升级为「用户管理」：展示全部账号与审批状态、冻结状态。
- 系统管理员可审批新账号（通过/拒绝）、冻结/解冻普通账号。
- 系统管理员可**强制重置任意账号的密码**，原密码立即失效，无需知道旧密码。
- 已登录用户可在「个人偏好 → 修改密码」中凭当前密码修改自己的密码，新密码长度 8–128 位。
- 修改密码、重置密码、冻结/解冻均写入动态日志。

### R3 · 文档与五档权限

| 可见范围 | 所有者 | 圈内成员 | 其他登录用户 | 未审批/冻结账号 | 匿名用户 |
| --- | --- | --- | --- | --- | --- |
| 私有 🔒 | 查看 + 编辑 | 不可见 | 不可见 | 不可见 | 仅凭分享链接查看 |
| 圈内可查看 👥 | 查看 + 编辑 | 查看 | 不可见 | 不可见 | 仅凭分享链接查看 |
| 圈内可编辑 ✍️ | 查看 + 编辑 | 查看 + 编辑 | 不可见 | 不可见 | 仅凭分享链接查看 |
| 全站可查看 🌍 | 查看 + 编辑 | 查看 | 查看 | 查看 | 仅凭分享链接查看 |
| 全站可编辑 🌱 | 查看 + 编辑 | 查看 + 编辑 | 查看 + 编辑 | 查看（不可编辑） | 仅凭分享链接查看 |

- 「圈内」档位必须选择自己所在的圈子，否则不允许保存。
- 私有文档即使关联圈子，圈内成员也看不到。
- 文档所有者始终能访问自己的文档；**只有所有者**能修改可见范围、圈子、所属文档集、分享链接和删除文档。
- 文档归入文档集后，**最终权限取文档与文档集中更严格的一方**。
- 未审批或冻结账号只按全站公开规则读取，文档所属文档集也必须是全站公开。

### R4 · 编辑器与阅读体验

- 双栏 Markdown 编辑/预览，工具栏、目录生成、GFM 表格与任务列表、代码高亮。
- 输入停止 1.2 秒后自动保存，也支持 `Ctrl/⌘ + S` 手动保存。
- 滚动联动：编辑区未聚焦时两栏按比例双向同步；编辑区有光标时，预览自动滚动到光标所在源码行对应的渲染位置。
- 适配大屏宽度，内容区在宽屏下保持舒适阅读宽度。
- 在编辑器中直接 `Ctrl/⌘ + V` 粘贴截图，或使用工具栏上传图片；图片保存到 `data/uploads/` 并自动插入 Markdown 引用。

### R5 · 文档集与 Markdown 导入

- 文档集拥有与文档相同的五档可见范围，可设置图标、简介、所属圈子；只有集主能修改或删除。
- 删除文档集只解除文档关联，不删除文档本身。
- 文档库右侧可选中文档集并批量导入 Markdown；文档集详情页也有相同入口。
- 每个 `.md` / `.markdown` 文件生成一篇独立文档：标题优先取 frontmatter `title`，其次正文第一个 `# 标题`，最后回退文件名；frontmatter `icon` 可作为图标。
- 单次最多 20 个文件，每个不超过 2 MB；导入的文档继承文档集的可见范围与圈子。

### R6 · 版本历史与搜索

- 编辑会先写入正文，再按节流策略保存快照：距上次快照超过 60 秒、累计变化 ≥ 500 字，或标题/图标变化时创建；手动保存、Ctrl/⌘ + S、切走页面会强制快照。恢复版本时也会先快照当前状态，因此恢复可被再次撤销。
- 每篇文档最多保留最近 50 个版本；文档锁定时仍可查看版本历史，但不能恢复。
- 文档库按标题 + 正文搜索，多个关键词按 AND 匹配，最多 8 个词；关键字通过 SQLite FTS5 trigram 索引 + `LIKE` 子串匹配，并继续套用权限过滤。命中词高亮并显示上下文摘要。未审批/冻结账号不启用搜索。
- 列表页使用写入时预计算的纯文本 `summary`，每页 24 篇，支持 `?page=` 翻页；不再为卡片读取全文。

### R7 · 匿名分享与访问存档

- 只有文档所有者能创建/查看分享，有效期可选 7 / 30 / 90 天或长期有效，可附备注并随时撤销。
- 分享 Token 为 24 字节随机值；链接是独立的只读授权，与文档站内可见范围无关。
- 匿名访问页无需登录；未审批或冻结账号不能打开分享页。
- `shares` 永久保留所有创建过的链接（含过期/撤销），`share_views` 记录每次访问的时间、IP 与 User-Agent。
- 「分享记录」页可查看累计访问、最近访问、二维码并撤销链接；二维码接口仅允许分享创建者调用，撤销允许分享创建者或文档所有者执行。

### R8 · PDF 导出

- 单篇文档导出；整集导出时自动附封面、目录与页码，并带上中文字体。
- 服务端校验文档/文档集权限；未审批或冻结账号仅能导出全站公开文档。
- 正文中的本站图片直接读取服务器文件，网络图片并发抓取（最多 4 路）并去重后转为内联 base64；无法读取的图片不会阻断导出。
- 使用共享的无头 Chromium（渲染串行排队）生成，路径可用 `CHROME_PATH` 覆盖。
- 响应带 `ETag` 与 `private, max-age=300`；内容按文档/文档集版本号缓存，重复导出直接返回缓存或 304。

### R9 · 字体与缩放偏好

- 「个人偏好」可按 10% 为单位在 50%–200% 之间缩放整套界面（根元素 `font-size` 驱动 rem）。
- 内置开源字体：思源黑体、思源宋体、JetBrains Mono，均为 OFL 授权；可上传自己的 WOFF2 / WOFF / TTF / OTF 字体（≤ 20 MB）。
- 个人偏好与修改密码入口都在此页；冻结账号不能进入。

### R10 · 圈子协作与解散

- 创建圈子后创建者是所有者；所有者不能直接添加或移除成员，成员只能通过申请审批加入。
- 「发现圈子」可按名称/简介/创建者搜索；申请可附言，同一圈子同时只能有一条待审批申请，被拒绝后可重新申请。
- 所有者或管理员可审批入圈申请；通过后自动成为普通成员。
- 所有者可以把现有成员授权为「管理员 / 成员」；管理员仅负责审批申请，不能改权限或管理文档。
- 普通成员可随时自行退出；**所有者可解散圈子**，解散后成员关系与入圈申请清除，圈内文档和文档集保留，只是不再关联该圈子。非所有者解散会被服务端拒绝。

### R11 · 文档锁定

- **只有文档所有者或系统管理员可以锁定/解锁**；系统管理员可以锁定他人文档。
- 锁定后**任何人（包括所有者与系统管理员）都不能编辑正文、标题、图标、可见范围或所属关系，不能删除，也不能恢复版本**；编辑页会跳回详情页。
- 版本历史仍可查看；解锁后所有原有权限规则立即恢复。
- 文档卡片、详情页与设置页均显示锁定状态与锁定人/时间，相关写操作在服务端统一拦截。

---

## 页面地图

| 路径 | 用途 |
| --- | --- |
| `/login` `/register` | 登录、注册 |
| `/pending` `/admin/users` | 审批状态/冻结提示、系统管理员用户管理 |
| `/dashboard` | 概览与最近动态 |
| `/documents` `/documents/new` | 文档库（搜索/筛选/文档集导入）、新建文档 |
| `/documents/[id]` `/edit` `/settings` | 阅读、编辑、权限/分享/锁定设置 |
| `/collections` `/collections/[id]` `/settings` | 文档集列表、详情与设置、整集导出与导入 |
| `/circles` `/circles/[id]` | 发现/创建圈子、成员管理、入圈审批、解散圈子 |
| `/shares` `/share/[token]` | 分享记录、匿名分享阅读页 |
| `/preferences` | 字号缩放、字体偏好、修改自己的密码 |

---

## 代码结构

```text
app/
  (app)/                 # 需登录的页面（文档、圈子、文档集、偏好、用户管理）
  api/                   # REST API：认证/密码、用户管理、文档、版本、锁定、圈子解散等
  share/[token]/         # 匿名分享页
  login/ register/       # 认证页
components/
  AdminUserList.tsx      # 审批、冻结/解冻、强制重置密码
  PreferencesPanel.tsx   # 字号、字体、修改自己的密码
  DissolveCircleButton.tsx # 所有者解散圈子（二次确认）
  DocumentEditor.tsx DocCard.tsx DocumentSettings.tsx VersionHistory.tsx ...
lib/
  access.ts              # 登录/审批/冻结/管理员的页面与 API 守卫
  auth.ts                # 会话、Cookie、密码哈希与校验，包含 destroySession
  db.ts                  # SQLite 建表、索引、旧库字段迁移、初始管理员与 system_seeds 标记
  doc-access.ts          # 文档 + 文档集 + 圈子的统一权限上下文（含锁定语义）
  permissions.ts         # 五档权限、文档集交集权限、冻结与锁定判定
  data/                  # 数据访问层，按领域拆分，index.ts 统一导出
    users.ts preferences.ts circles.ts collections.ts
    documents.ts versions.ts shares.ts activity.ts stats.ts
  markdown-html.ts pdf.ts pdf-images.ts rehype-source-lines.ts
  fonts.ts search.ts toc.ts utils.ts types.ts
  seed.ts                # 初始管理员 + 幂等创建默认公开文档库与两篇指南
```

结构优化要点：

- `lib/data.ts` 已按领域拆到 `lib/data/`，调用方仍从 `@/lib/data` 导入。
- `lib/doc-access.ts` 统一构建文档权限上下文，避免页面与 API 重复查询。
- 冻结判定集中在 `lib/access.ts` 与 `lib/permissions.ts`，页面和 API 共用同一规则。
- 分享链接由 `lib/utils.ts` 的 `sharePath` / `shareUrl` 统一生成。
- 会话删除统一走 `auth.ts` 的 `destroySession`。
- 系统默认内容通过 `system_seeds` 一次性标记，既有库升级时也会自动补齐，不会重复创建。

---

## 主要 API

除 `/api/auth/*` 与匿名分享页外，接口均要求登录；写操作还要求账号已审批且未冻结。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/register` `/api/auth/login` `/api/auth/logout` | 注册、登录、登出 |
| POST | `/api/auth/password` | 修改自己的密码（`currentPassword` + `newPassword`） |
| GET | `/api/admin/users` | 系统管理员查看全部账号 |
| PATCH | `/api/admin/users/[id]` | body `{ "status": "active"\|"rejected" }` 或 `{ "frozen": true\|false }`，两者互斥 |
| POST | `/api/admin/users/[id]/reset-password` | 系统管理员强制重置密码（body `{ "password" }`） |
| POST | `/api/documents` | 新建文档（可指定 `collection_id`） |
| PATCH / DELETE | `/api/documents/[id]` | 编辑正文 / 删除文档（自动保存按策略存版本，`forceVersion: true` 强制快照；删除仅所有者；锁定均禁止） |
| GET | `/api/documents/[id]/versions` | 查看版本历史（锁定期间仍可查看） |
| POST | `/api/documents/[id]/versions/[versionId]` | 恢复版本（旧状态先存新版本；锁定禁止） |
| POST | `/api/documents/[id]/lock` | 锁定 / 解锁，body `{ "locked": true\|false }`（仅所有者或系统管理员） |
| POST | `/api/collections` | 新建文档集 |
| PATCH / DELETE | `/api/collections/[id]` | 修改 / 删除文档集（仅所有者；删除不删文档） |
| POST | `/api/collections/[id]/import` | 批量导入 Markdown（`multipart/form-data`，字段 `files`） |
| GET | `/api/export/document/[id]` | 导出单篇 PDF（支持 `If-None-Match` 条件请求） |
| GET | `/api/export/collection/[id]` | 导出整集 PDF（支持 `If-None-Match` 条件请求） |
| POST | `/api/uploads` | 上传图片（`multipart/form-data`，字段 `file`） |
| GET | `/api/uploads/[name]` | 读取已上传图片（文件名白名单） |
| GET / POST | `/api/documents/[id]/shares` | 查看 / 创建分享（仅所有者） |
| DELETE | `/api/shares/[id]` | 撤销分享（创建者或文档所有者） |
| GET | `/api/shares/[id]/qr` | 分享二维码 SVG（仅创建者） |
| GET / PATCH | `/api/preferences` | 查看 / 保存字号与字体偏好 |
| POST | `/api/fonts` | 上传自定义字体（`multipart/form-data`，字段 `file`） |
| DELETE | `/api/fonts/[id]` | 删除自己的自定义字体 |
| GET | `/api/fonts/[id]/file` | 读取字体文件（供 `@font-face`） |
| GET / POST | `/api/circles` | 发现圈子（`?q=`）/ 创建圈子 |
| PATCH / DELETE | `/api/circles/[id]` | 修改信息 / 所有者解散圈子 |
| PATCH | `/api/circles/[id]/members/[userId]` | 所有者将现有成员授权为管理员/成员 |
| DELETE | `/api/circles/[id]/leave` | 成员自行退出（无需审批） |
| GET / POST | `/api/circles/[id]/requests` | 查看待审批申请 / 提交入圈申请 |
| PATCH | `/api/circles/[id]/requests/[requestId]` | 通过或拒绝申请（所有者/管理员） |
| DELETE | `/api/circles/[id]/requests/[requestId]` | 申请人撤回自己的待审批申请 |

---

## 性能实现

- 文档列表查询不再读取 `content`，改为读取写入时生成的 `summary`；`LIMIT/OFFSET` 分页在 SQL 完成，统计子查询改为一次性聚合。
- 搜索使用 FTS5 trigram 虚拟表与触发器自动同步索引；权限条件仍与列表一致，FTS 结果不会绕过文档/文档集/圈子可见范围。
- 编辑器输入框保持即时响应，预览使用 `useDeferredValue` + `React.memo`，代码高亮只注册常用语言；光标对齐按帧节流并缓存块位置。
- PDF 使用单实例 Chromium + 串行队列，图片内联并发且去重，按内容版本缓存并支持条件请求。
- 密码哈希/校验改为异步 bcrypt；同一请求内 `getCurrentUser()` 使用 React `cache` 去重，并定期清理过期会话。
- 常用列表/权限字段建复合索引；圈子发现搜索下推到 SQL 并限制返回条数。

---

## 数据安全与约束

- SQL 全部使用参数化查询；Markdown 渲染不开启 raw HTML，避免 XSS。
- 密码统一 bcrypt 哈希；强制重置与个人修改都会立即作废旧密码。
- 冻结是独立的数据库字段，不改变审批状态；解冻后权限自动恢复。
- 不能冻结自己或系统管理员；非所有者不能解散圈子。
- 图片上传只允许 PNG / JPG / GIF / WebP 且不超过 10 MB，文件名随机；读取接口用白名单正则防止路径穿越。
- 字体上传只允许 WOFF2 / WOFF / TTF / OTF 且不超过 20 MB，文件名随机；字体文件接口按数据库记录白名单读取。
- PDF 导出在服务端校验权限；网络图片由服务端抓取并限制常见图片格式与 12 MB 大小。
- 权限在页面与服务端 API 两侧都校验；锁定、冻结在服务端拦截，不能靠前端绕过。
- 删除文档级联清除其分享与访问日志；删除文档集或解散圈子只解除关联，不删除文档。

---

## 验证

```bash
npm run typecheck   # TypeScript 类型检查
npm run build       # 生产构建
npm run start       # 启动生产服务
```

人工回归建议：

1. 用 `admin` / `admin1234` 登录，确认进入「用户管理」而非旧「用户审批」。
2. 注册新账号，审批前和冻结期间都只能看到「晴夏知识库使用指南」中的两篇公开文档，不能写作；解冻后恢复。
3. 在用户管理中强制重置密码，在个人偏好中修改自己的密码，确认旧密码失效、新密码可登录。
4. 建圈子并关联一篇文档，成员解散应被拒绝；所有者输入圈名确认解散后，成员关系清除但文档仍保留。
5. 管理员锁定他人文档，确认编辑/删除/恢复均被拦截，解锁后恢复。
6. 重启服务两次，确认默认文档库仍只有 1 个文档集和 2 篇指南文档，Markdown 示例中的表格与代码块正常渲染。
7. 搜索「语法」确认 FTS5 结果；导出同一 PDF 两次并带上 `ETag` 确认第二次返回 304；连续小幅编辑确认版本不会每次都新增。
