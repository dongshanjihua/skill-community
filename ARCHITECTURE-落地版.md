# 技能社区 / Skill 内享 · 落地版系统架构设计

> 文档性质：架构设计 + 后端选型 + 任务分解（仅架构，不含实现代码）
> 编写人：架构师（Bob / 高见远）
> 配套文档：本文档 + `docs/sequence-diagram.mermaid`（时序图）+ `docs/class-diagram.mermaid`（数据模型类图）
> 关联输入：`PRD-落地版.md`（Alice 编写，11 条 P0 需求）

---

## 0. 关键约束与范围（先对齐）

| 维度 | 结论 |
|------|------|
| Owner 画像 | 银行实习生，9 月返校读研；自认非技术、电脑基础弱 |
| 硬性要求 | **零运维 / 免费或极低成本 / 公网易部署 / 手机电脑都能开 / owner 不必长期维护服务器** |
| 数据性质 | 技能种草社区，**不涉及银行内网、信创、合规**；内容为工具/经验分享，**不含客户敏感数据** |
| 部署目标 | 公网、演示级可用性（容忍偶发宕机/冷启动，不承诺 SLA） |
| 前端现状 | 已存在 React18 + Vite + MUI + Tailwind，MoodOS 视觉，7 页面；数据是 mock，状态用 reducer 集中管理 |
| 本期目标 | 真全栈、多用户、数据持久化、角色权限、审核流、搜索走后端 |

> 基于以上约束，**后端选型的唯一优先级是「owner 友好度 + 零运维 + 免费」**，性能/扩展性排后。下文方案 A 正是为此而生。

---

## A. 后端技术栈方案（核心决策）

### A.1 三个候选方案对比

| 方案 | 后端 / 数据库 | 认证 | 部署方式（免费层） | 运维复杂度 | Owner 友好度 | 优 | 劣 |
|------|--------------|------|-------------------|-----------|-------------|----|----|
| **A. Supabase（BaaS）** ✅推荐 | Postgres + 内置 Auth + RLS + Storage；自动生成 REST/GraphQL | Supabase Auth（邮箱/密码式，关邮件确认） | 前端 Vercel/Netlify/CF Pages 免费静态托管；DB/Auth 由 Supabase 托管（免费 2 项目 / 500MB / 50k MAU） | **极低**：无服务器可维护，仅一次性跑 SQL 迁移 | **极高**：网页后台点几下；工程师初始化后基本零操作 | 零服务器运维；Auth/DB/存储一体；RLS 天然做权限；Postgres 易迁移；免费额度够用 | RLS 策略需工程师一次性写对；数据在第三方公有云（但内容非敏感，可接受） |
| B. 自托管轻后端（Node+SQLite） | Node + Express/Fastify + SQLite（或 Postgres） | 自写 JWT（jsonwebtoken + bcrypt） | Render / Railway 免费层跑一个服务 + 前端同托管 | **中**：需维护一个服务进程、环境变量、依赖升级 | **低**：要懂 git 部署、看日志；免费层**会休眠冷启动 ~30s**，手机打开慢 | 完全自控、逻辑透明；SQLite 单文件易备份 | 免费层休眠伤体验；owner 需理解部署/重启；长期要升级依赖；违背「零运维」 |
| C. 边缘方案（CF Workers + D1） | Cloudflare Workers + D1(SQLite) + Access | 自写 / CF Access | Cloudflare 免费层（请求额度有限） | **低-中**：无服务器，但逻辑全自写 | **低**：Workers 调试、D1 迁移、绑定对小白不友好 | 全球边缘、零冷启动、免费 | D1 较新；Auth/权限全自写工作量大；免费额度有请求上限；小白排错难 |

### A.2 明确推荐：**方案 A — Supabase（BaaS）**

**推荐理由（按 owner 约束逐条对齐）：**
1. **零运维**：数据库、认证、存储全由 Supabase 托管，owner 不需要 SSH、不需要维护进程、不需要半夜重启。
2. **免费**：Supabase 免费层（无需信用卡）含 500MB 数据库、50k 月活用户、1GB 存储——对「几十~几百帖 / 数百用户」规模绰绰有余。前端 Vercel 免费层也无需信用卡。
3. **公网易部署 + 手机能开**：前端是纯静态 SPA，Vercel 一键 git 部署、自动 HTTPS、全球 CDN，手机浏览器直接开；Supabase 托管服务常驻、无冷启动。
4. **非技术 owner 能搞定**：日常运营在 Supabase 网页后台 + 前端页面完成；初始化 SQL 由工程师写好，owner 只需「复制粘贴运行一次」或直接由工程师代跑。
5. **安全靠 RLS 而非人肉**：行级安全策略（Row-Level Security）在数据层强制权限，前端绕过也改不了别人的数据 / 进不了后台。
6. **扩展/迁移无痛**：底层就是标准 Postgres，未来要自托管或换云，导出 SQL 即可迁移；也可平滑升级到 Supabase 付费 plan 提可用性。

**Supabase 在本项目里的角色：**
- **数据库**：`profiles / posts / likes / favorites / comments / sensitive_words / audit_log / notifications` 8 张表（见 C 节）。
- **认证**：Supabase Auth 提供真实注册/登录，签发 JWT；`profiles.role` 区分 `user / admin`。
- **权限**：RLS 策略在数据层落地（见 schema）。
- **服务端逻辑**：用 **Supabase Edge Functions（Deno，Serverless，零运维）** 承载「敏感词服务端二次校验」「管理员审核状态流转」「统计聚合」三处自定义逻辑——这部分避免前端直改核心状态，满足 REQ-P0-08/09/10。
- **存储（v1 暂不用）**：图片上传留到 P1，先用外链/占位图。

> **为何不推荐 B/C**：B 的免费层休眠会直接伤害「手机电脑都能开」的体验，且要 owner 长期面对服务进程；C 工作量大、排错对非技术 owner 不友好。A 在本项目约束下综合最优。

### A.3 若后续要迁移 / 扩展
- **扩规模**：Supabase 免费 → 付费 plan（按量，仍零运维）；或把同一套 Postgres schema 迁到任意托管 Postgres（Railway/RDS/自建）。
- **加图片上传**：启用 Supabase Storage（已内置），前端加上传组件即可，无需另搭服务。
- **换前端托管**：Vercel / Netlify / Cloudflare Pages 任意换，仅改环境变量与目标平台。

---

## B. 实现方案 + 框架选型

### B.1 前端：沿用现有 React + MUI + Tailwind，**不重做 UI**
- 视觉（MoodOS / `moodTheme.js`）、组件（`GlassPanel / StatusChip / RatingStars / PostCard` 等）全部保留，避免返工。
- **唯一必要的前端结构性改造**：
  1. **路由**：把 `App.jsx` 里 `state.view` 模拟路由换成 **`react-router-dom`**（BrowserRouter + `<Routes>`），便于做路由守卫（`ProtectedRoute`）防越权进 `/admin`（REQ-P0-11）。
  2. **数据访问层**：新建 `src/lib/api.js`，把现在 reducer 里对 `mockData` 的读写，改为调用 Supabase（SDK + Edge Functions）。`AppContext` 从「自己改 mock」变成「调 api 再更新 UI 状态」。
  3. **认证上下文**：新建 `src/hooks/useAuth.js`（或并入 AppContext），订阅 Supabase `onAuthStateChange`，持有 `user / profile / role`，自动持久化 token。

### B.2 数据层重构映射（现有 reducer 动作 → 新实现）

| 现有 reducer 动作 | 新实现 | 说明 |
|------------------|--------|------|
| `LOGIN / LOGOUT / SET_ROLE` | `useAuth` + Supabase Auth | 真登录；role 来自 `profiles` |
| `TOGGLE_FAVORITE` | `api.toggleFavorite(postId)` | 写 `favorites` 表，按 `(post_id,user_id)` 去重 |
| `RATE_POST` / `ADD_COMMENT` | `api.addComment(postId,{content?,rating})` | `comments` 表，rating 聚合进 `posts.rating_avg` |
| `PUBLISH_POST` | `api.publish(form)` → Edge Fn | 服务端敏感词校验后落 `posts(status=pending-review)` |
| `WITHDRAW_POST` | `api.withdraw(postId)` | `status=removed` |
| `REPUBLISH_POST` | `api.resubmit(postId)` | `status=pending-review` |
| `MODERATE` | `api.admin.moderate(postId,action,reason)` → Edge Fn | 状态流转 + 写审计 + 通知 |
| `ADD/REMOVE_SENSITIVE_WORD` | `api.admin.addWord/removeWord` | 仅 admin |
| 通知已读 | `api.markNotificationRead(id)` | |
| `selectDiscoverResults` 搜索/筛选/排序 | `api.listPosts({keyword,category,sort})` | **走后端**（REQ-P0-07） |
| `detectSensitiveWords` | 保留前端版（体验层）+ 服务端兜底 | REQ-P0-09 |

> reducer 改造后只保留**纯 UI 状态**（toast / search 条件 / moreOpen / loading），所有业务数据来自后端；`initialState` 不再 import `mockData`。

---

## C. 数据模型（ER 表 + 关系）

### C.1 ER 图（Mermaid）

```mermaid
erDiagram
    profiles ||--o{ posts : "发布"
    profiles ||--o{ likes : "点赞"
    profiles ||--o{ favorites : "收藏"
    profiles ||--o{ comments : "评论"
    posts ||--o{ likes : "被点赞"
    posts ||--o{ favorites : "被收藏"
    posts ||--o{ comments : "有评论"
    posts ||--o{ audit_log : "被审核"
    profiles |o--o{ notifications : "接收"
    sensitive_words ||--o{ posts : "服务端校验"

    profiles {
        uuid id PK "=auth.users.id"
        text username
        text display_name
        text dept
        text title
        text role "user|admin"
        timestamptz created_at
    }
    posts {
        uuid id PK
        uuid author_id FK "profiles.id"
        post_type type "skill|experience"
        text title
        post_category category
        text summary
        text body
        text usage
        text link
        text zip
        text[] tags
        int reads
        int favs_count
        numeric rating_avg
        int rating_count
        post_status status
        text review_result
        text reject_reason
        uuid moderated_by FK "profiles.id"
        timestamptz moderated_at
        timestamptz created_at
        timestamptz updated_at
    }
    likes {
        uuid id PK
        uuid post_id FK
        uuid user_id FK
        timestamptz created_at
    }
    favorites {
        uuid id PK
        uuid post_id FK
        uuid user_id FK
        timestamptz created_at
    }
    comments {
        uuid id PK
        uuid post_id FK
        uuid user_id FK
        text content
        int rating
        timestamptz created_at
    }
    sensitive_words {
        uuid id PK
        text word
        uuid created_by FK
        timestamptz created_at
    }
    audit_log {
        uuid id PK
        uuid actor_id FK
        text actor_name
        text action
        uuid target_post_id FK
        text target_title
        text note
        timestamptz created_at
    }
    notifications {
        uuid id PK
        uuid recipient_id FK "null=广播给管理员"
        text type
        text title
        text desc
        bool unread
        timestamptz created_at
    }
```

### C.2 实体字段说明

| 实体 | 关键字段 | 说明 / 关系 |
|------|---------|------------|
| **profiles** | `id`(PK,=auth.uid) `username` `display_name` `dept` `title` `role∈{user,admin}` `created_at` | Supabase Auth 用户注册后，触发器自动建 profile；密码哈希由 Auth 托管，**不落本项目表** |
| **posts** | `id` `author_id`→profiles `type∈{skill,experience}` `title` `category`(枚举) `summary` `body` `usage` `link` `zip` `tags:text[]` `reads` `favs_count` `rating_avg` `rating_count` `status`(枚举) `review_result` `reject_reason` `moderated_by` `moderated_at` `created_at` `updated_at` | 核心实体；`status` 状态机见下；`acquire{link,zip,guide}` 在落地版简化为 `link`+`zip` 两个字段（guide 文案前端常量） |
| **likes** | `id` `post_id`→posts `user_id`→profiles `created_at` | 唯一约束 `(post_id,user_id)` → 天然去重、可取消 |
| **favorites** | `id` `post_id` `user_id` `created_at` | 唯一约束 `(post_id,user_id)` → 去重 |
| **comments** | `id` `post_id` `user_id` `content` `rating`(0~5) `created_at` | 评论与评分合一（纯评分 = content 为空、rating>0）；`rating_avg` 由触发器/查询聚合 |
| **sensitive_words** | `id` `word` `created_by` `created_at` | 词库；前端体验层 + 服务端 Edge Fn 共用 |
| **audit_log** | `id` `actor_id` `actor_name` `action` `target_post_id` `target_title` `note` `created_at` | 所有审核动作留痕（REQ-P0-08） |
| **notifications** | `id` `recipient_id`(可空) `type` `title` `desc` `unread` `created_at` | `recipient_id=null` 表示广播给管理员（v1 主要在admin侧） |
| **categories**（枚举） | `post_category` 枚举：`效率工具/数据分析/自动化脚本/设计素材/文档模板/安全合规/AI 提效/新人指南` | 固定 8 类，与现有 `CATEGORIES` 对齐；不单独建表，用枚举+CHECK |

### C.3 帖子状态机（统一枚举 `post_status`）

```
                ┌──────────────┐
   发布/重提 ──► │pending-review│ ◄──── 作者整改后「重提」(rejected/removed → pending-review)
                └──────┬───────┘
             管理员「通过」
                       │
                       ▼
                 ┌─────────┐   管理员「下架」   ┌──────────┐
                 │ normal  │ ───────────────► │taken-down│
                 └─────────┘                  └──────────┘
                       ▲                           │
                       │ 管理员「恢复上架」         │
                       └───────────────────────────┘
   作者「撤回」：normal/rejected/pending-review → removed
   审核「拒绝」：pending-review → rejected（作者可重提）
```

枚举值：`pending-review` / `normal` / `rejected` / `taken-down` / `removed`。

---

## D. 接口设计（API 列表）

逻辑接口层（前端 `src/lib/api.js` 调用）。底层 = Supabase REST（RLS 管控）+ 3 个 Edge Functions。
标注：`🔓` 公开 / `🔒` 需登录 / `🛡` 需 admin 角色。

### D.1 认证 Auth
| 接口 | 方法 | 鉴权 | 说明 |
|------|------|------|------|
| `auth.register(username, password)` | — | 🔓 | Supabase `signUp`（email=`${username}@skillhub.local`，关闭邮件确认） |
| `auth.login(username, password)` | — | 🔓 | Supabase `signInWithPassword` → 返回 session(JWT) |
| `auth.logout()` | — | 🔒 | `signOut`，清除本地会话 |
| `auth.me()` | — | 🔒 | 取 `auth.getUser()` + `profiles`（含 role） |
| 会话持久化 | — | — | supabase-js 自动存 `localStorage`，`onAuthStateChange` 驱动 |

### D.2 帖子 Posts
| 接口 | 方法 | 鉴权 | 说明 |
|------|------|------|------|
| `listPosts({keyword, category, sort})` | GET | 🔓 | 后端搜索/筛选/排序（REQ-P0-07）；RLS 仅返回 `normal` + 自己的非下架帖 |
| `getPost(id)` | GET | 🔓 | 详情；附带 `comments`、当前用户 `liked/favorited` 标记、作者信息 |
| `publish(form)` | POST | 🔒 | → **Edge Fn `validate-sensitive`**：服务端敏感词校验 → 落 `posts(status=pending-review)` → 给管理员发通知 |
| `updatePost(id, patch)` | PATCH | 🔒 | 仅作者改自己 `pending-review/rejected/removed` 帖的内容（不能改 status） |
| `withdraw(id)` | POST | 🔒 | 作者撤回 → `status=removed` |
| `resubmit(id)` | POST | 🔒 | `removed/rejected → pending-review` |

### D.3 互动：点赞 / 收藏 / 评论
| 接口 | 方法 | 鉴权 | 说明 |
|------|------|------|------|
| `toggleLike(postId)` | POST/DELETE | 🔒 | 按用户去重、可取消（REQ-P0-04） |
| `toggleFavorite(postId)` | POST/DELETE | 🔒 | 按用户去重（REQ-P0-05） |
| `addComment(postId, {content, rating})` | POST | 🔒 | 评论/评分关联用户与帖子（REQ-P0-06） |
| `getComments(postId)` | GET | 🔓 | 详情内联，也可单独取 |

### D.4 管理后台 Admin（🛡 需 admin）
| 接口 | 方法 | 鉴权 | 说明 |
|------|------|------|------|
| `admin.queue(status)` | GET | 🛡 | 审核队列（按 status 过滤） |
| `admin.moderate(postId, action, reason?)` | POST | 🛡 | → **Edge Fn `moderate`**：状态流转 + 写 `audit_log` + 通知作者（REQ-P0-08） |
| `admin.listWords()` / `addWord(word)` / `removeWord(word)` | GET/POST/DELETE | 🛡 | 敏感词库维护 |
| `admin.stats()` | GET | 🛡 | → **Edge Fn `stats`**：真实数据聚合（REQ-P0-10） |
| `admin.auditLog()` | GET | 🛡 | 审计日志 |
| `admin.notifications()` / `markRead(id)` | GET/POST | 🛡 | 通知中心（P1 扩展，v1 在后台内） |

### D.5 Edge Functions（自定义服务端逻辑，零运维）
| 函数 | 职责 |
|------|------|
| `validate-sensitive` | 发布时查 `sensitive_words` 命中检测，命中则返回 422（服务端兜底，REQ-P0-09）；通过则插入 `pending-review` 并通知管理员 |
| `moderate` | 校验 caller `role=admin`；执行状态流转；写 `audit_log`；必要时通知作者 |
| `stats` | 聚合帖子数/待审数/用户数/分类分布/平均评分等 |

> 可选加固：在 `posts` 上加 `BEFORE INSERT/UPDATE` 触发器调敏感词函数，做纵深防御（与 Edge Fn 二选一或并存）。

---

## E. 程序调用流程（时序图 Mermaid）

> 完整三图另存于 `docs/sequence-diagram.mermaid`。

### E.1 发布 → 进审核队列

```mermaid
sequenceDiagram
    actor U as 用户
    participant P as PublishPage
    participant API as api.publish()
    participant FN as Edge Fn: validate-sensitive
    participant DB as Postgres(posts/sensitive_words)
    participant N as notifications
    U->>P: 填写表单并提交
    P->>API: publish({title,category,summary,body,link,tags...})
    API->>FN: POST /functions/v1/publish (携带 JWT)
    FN->>DB: 查询 sensitive_words 命中检测
    alt 命中敏感词
        FN-->>API: 422 {code:SENSITIVE_WORD, words:[...]}
        API-->>P: 抛出错误
        P-->>U: Toast 提示被拦截（服务端兜底）
    else 通过
        FN->>DB: INSERT posts(status='pending-review', author_id=auth.uid())
        FN->>N: 插入通知(recipient=null, type='review')
        FN-->>API: 200 {post}
        API-->>P: 返回新帖
        P-->>U: Toast「已进入待审核」→ 跳转个人页
    end
```

### E.2 管理员审核 → 状态流转

```mermaid
sequenceDiagram
    actor A as 管理员
    participant AP as AdminPage
    participant API as api.admin.moderate()
    participant FN as Edge Fn: moderate
    participant DB as Postgres(posts/audit_log/notifications)
    A->>AP: 对待审帖点 通过/拒绝(填理由)/下架
    AP->>API: moderate(postId, action, reason?)
    API->>FN: POST /functions/v1/moderate (JWT)
    FN->>DB: 校验 caller role='admin' (profiles.role)
    alt 非管理员
        FN-->>API: 403 {code:FORBIDDEN}
    else 通过校验
        FN->>DB: UPDATE posts(status/review_result/reject_reason/moderated_by/at)
        FN->>DB: INSERT audit_log(actor, action, target, note)
        opt 拒绝或下架
            FN->>DB: INSERT notifications(recipient=author)
        end
        FN-->>API: 200 {post, queueCounts}
        API-->>AP: 刷新队列 + 审计 + 通知
        AP-->>A: 看到状态变更与最新计数
    end
```

### E.3 登录 → Token → 路由守卫

```mermaid
sequenceDiagram
    actor U as 用户
    participant LP as LoginPage
    participant API as api.login()
    participant AUTH as Supabase Auth
    participant CTX as useAuth
    participant RT as ProtectedRoute(/admin)
    U->>LP: 输入用户名+密码 → 登录
    LP->>API: login(username, password)
    API->>AUTH: signInWithPassword(email=username@skillhub.local, password)
    AUTH-->>API: session(JWT access+refresh)
    Note over AUTH: supabase-js 自动持久化到 localStorage
    API->>CTX: onAuthStateChange → 拉取 profiles(role)
    CTX-->>LP: 已登录 + role
    U->>RT: 访问 /admin
    RT->>CTX: 读取 role
    alt role=='admin'
        RT-->>U: 渲染 AdminPage
    else 否则
        RT-->>U: 重定向 /login（提示无权限）
    end
```

---

## F. 文件列表及相对路径

> 基于现有 `src/` 结构；标注「新增 / 修改 / 删除」。后端（Supabase）以 SQL + Edge Functions 形式交付，不放进前端仓库根（建议独立 `supabase/` 目录或同一仓库子目录）。

### F.1 新增后端（Supabase 项目文件，`supabase/`）
| 路径 | 作用 |
|------|------|
| `supabase/config.toml` | Supabase CLI 配置 |
| `supabase/migrations/0001_init.sql` | 建表、枚举、RLS 策略 |
| `supabase/seed.sql` | 种子：分类枚举值、默认敏感词、首个管理员 profile |
| `supabase/functions/publish/index.ts` | Edge Fn：敏感词校验 + 落库 |
| `supabase/functions/moderate/index.ts` | Edge Fn：审核状态流转 + 审计 + 通知 |
| `supabase/functions/stats/index.ts` | Edge Fn：统计聚合 |

### F.2 改造前端数据层（核心）
| 路径 | 动作 | 说明 |
|------|------|------|
| `src/lib/supabaseClient.js` | 新增 | `createClient(URL, ANON_KEY)` |
| `src/lib/api.js` | 新增 | 所有数据访问函数（auth/posts/likes/favorites/comments/admin），封装 SDK + Edge Fn 调用 |
| `src/lib/types.js` | 新增 | 状态枚举、角色常量、接口返回类型（JS 常量，便于跨文件统一） |
| `src/hooks/useAuth.js` | 新增 | 订阅 auth 状态，暴露 `user/profile/role/ready` |
| `src/state/AppContext.jsx` | 修改 | 业务动作改调 `api.js`；保留 toast/loading 等 UI 状态 |
| `src/state/reducer.js` | 修改 | 删除 mock 数据；仅留 UI 状态（toast/search/moreOpen） |
| `src/state/selectors.js` | 修改 | 保留 `detectSensitiveWords`（体验层）；`selectDiscoverResults` 改为调后端或本地兜底 |
| `src/data/mockData.js` | 修改/删除 | 删除 mock 帖子/评论等业务数据；仅保留 `CATEGORIES`/`STATUS_META` 等常量（或迁到 `types.js`） |

### F.3 改造页面逻辑（读真实数据 / 调真实接口）
| 路径 | 动作 | 说明 |
|------|------|------|
| `src/pages/HomePage.jsx` | 修改 | 列表/Top10/推荐改从 `api.listPosts` 取 |
| `src/pages/DiscoverPage.jsx` | 修改 | 搜索/分类/排序改调后端 `listPosts` |
| `src/pages/DetailPage.jsx` | 修改 | 详情 + 评论 + 点赞/收藏状态（按当前用户） |
| `src/pages/PublishPage.jsx` | 修改 | 提交改调 `api.publish`（Edge Fn 校验） |
| `src/pages/ProfilePage.jsx` | 修改 | 我的发布/收藏/草稿读真实数据；撤回/重提接 api |
| `src/pages/AdminPage.jsx` | 修改 | 审核/敏感词/统计/日志/通知全部接 admin api |
| `src/pages/LoginPage.jsx` | 修改 | 改真实注册/登录表单（替代 mock 切换） |

### F.4 新增路由守卫 / 认证 / 部署
| 路径 | 动作 | 说明 |
|------|------|------|
| `src/router.jsx` | 新增 | 路由表 + `ProtectedRoute`（/admin 需 admin；publish/profile 需登录） |
| `src/App.jsx` | 修改 | 用 `<Routes>` 替换 `renderView(state.view)`；保留布局壳（TopNav/BottomNav） |
| `src/main.jsx` | 修改 | 包 `BrowserRouter` + `AuthProvider` |
| `.env.example` / `.env` | 新增 | `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` |
| `vite.config.js` | 微调 | 如需可加 env 类型提示（可不改） |
| `vercel.json` | 新增（可选） | 静态托管配置 |
| `README-部署.md` | 新增 | owner 部署步骤（Vercel + Supabase 初始化） |

---

## G. 任务列表（有序、含依赖、按实现顺序）

> 依赖方向：后端基建/数据模型/认证 → 前端数据层 → 页面接真实数据 → 部署。可并行项已标注。

| ID | 任务 | 依赖 | 优先级 | 交付物 |
|----|------|------|--------|--------|
| **T1** | 搭建 Supabase 项目 + CLI + 前端环境变量 | — | P0 | Supabase 项目、`.env.example`（`VITE_SUPABASE_URL`/`ANON_KEY`）、`supabaseClient.js` |
| **T2** | 数据模型与 RLS（`0001_init.sql` + `seed.sql`） | T1 | P0 | 8 张表 + 枚举 + RLS 策略 + 种子（分类/敏感词/首个管理员） |
| **T3** | 认证上下文 + 登录注册页 + 路由守卫 | T1 | P0 | `useAuth.js`、`LoginPage` 改造、`router.jsx`、`ProtectedRoute`、`App.jsx` 路由化、`main.jsx` |
| **T4** | 前端数据访问层 `api.js` + AppContext/reducer 重构 | T1,T2 | P0 | `api.js`、`types.js`、reducer 去 mock、selectors 调整、清理 mockData |
| **T5** | Edge Functions：敏感词校验 / 审核流转 / 统计 | T2 | P0 | `publish` / `moderate` / `stats` 三个函数 |
| **T6** | 首页 + 发现页（列表/搜索/筛选走后端） | T4 | P0 | `HomePage` / `DiscoverPage` 接 `listPosts` |
| **T7** | 详情页（评论/评分/点赞/收藏） | T4 | P0 | `DetailPage` 接真实详情与互动接口 |
| **T8** | 发布页（接 Edge Fn 落库） | T4,T5 | P0 | `PublishPage` 调 `api.publish` |
| **T9** | 个人页（我的发布/收藏/撤回/重提） | T4 | P0 | `ProfilePage` 接真实数据 |
| **T10** | 管理后台（审核/敏感词/统计/日志/通知） | T4,T5 | P0 | `AdminPage` 全面接 admin api |
| **T11** | 部署（Vercel 静态托管 + 环境变量 + README） | T3–T10 | P0 | 公网可访问、手机可开、`README-部署.md` |

**依赖图（Mermaid）**
```mermaid
graph TD
    T1[T1 后端基建] --> T2[T2 数据模型+RLS]
    T1 --> T3[T3 认证+路由守卫]
    T1 --> T4[T4 数据访问层]
    T2 --> T5[T5 Edge Functions]
    T2 --> T4
    T4 --> T6[T6 首页/发现]
    T4 --> T7[T7 详情页]
    T4 --> T8[T8 发布页]
    T4 --> T9[T9 个人页]
    T4 --> T10[T10 管理后台]
    T5 --> T8
    T5 --> T10
    T3 --> T11[T11 部署]
    T6 --> T11
    T7 --> T11
    T8 --> T11
    T9 --> T11
    T10 --> T11
```

---

## H. 依赖包列表

### H.1 前端新增依赖（在现有 React18+MUI+Tailwind 基础上）
```
@supabase/supabase-js   ^2.x    # 连接 Supabase（Auth/DB/Edge Fn）
react-router-dom       ^6.x    # 路由 + 路由守卫
```
> 现有 `@mui/material` `@emotion/*` `react` `react-dom` `tailwindcss` `vite` 全部保留。

### H.2 后端依赖
- **方案 A（推荐，落地）**：Supabase 为托管服务，**前端仓库无后端 npm 依赖**。
  - 本地开发工具：`supabase` CLI（全局安装，非运行时依赖）。
  - Edge Functions 运行于 Deno，使用 Supabase 自带运行时，**无需额外 npm 包**。
- **方案 B（备选，若改主意）**：`express` `better-sqlite3`（或 `prisma`+Postgres） `bcryptjs` `jsonwebtoken` `cors` `dotenv`。
- **方案 C（备选）**：`wrangler` + D1 binding，逻辑全自写。

---

## I. 共享知识（跨文件约定）

| 约定项 | 值 / 规则 |
|--------|----------|
| 环境变量 | `VITE_SUPABASE_URL`（项目 URL）、`VITE_SUPABASE_ANON_KEY`（anon public key）；Edge Fn 通过项目内部地址调用，无需前端暴露 service_role |
| Token 存储 | 由 supabase-js 自动持久化于 `localStorage`（key 形如 `sb-<ref>-auth-token`），**不自定义 key**；SPA 场景可接受，内容为低敏感技能分享 |
| 错误码约定 | Supabase 原生 `{code,message,details}`；自定义 Edge Fn 统一返回 `{error:true, code, message}` + 标准 HTTP 状态（400/401/403/422/500）。前端封装 `ApiError{status,code,message}` |
| 状态枚举（统一） | `post_status`: `pending-review|normal|rejected|taken-down|removed`；`role`: `user|admin`；`post_type`: `skill|experience`；`category`: 8 个固定值（见 C.2） |
| 敏感词 | `sensitive_words` 表为前后端唯一词源；前端体验层 `detectSensitiveWords` + 服务端 `validate-sensitive` 双重校验 |
| 日期格式 | 库内 `timestamptz`（ISO 8601 UTC）；前端按需本地化展示 |
| 排序参数 | `sort ∈ {hot, new, rating}`，对应 `reads+favs_count+rating_count` / `created_at desc` / `rating_avg desc` |
| 公开范围 | 列表/详情/搜索 **无需登录**；互动（收藏/评分/评论/发布）与后台 **需登录/管理员**（见 J 默认） |

---

## J. 待明确事项（6 问 + 推荐默认值）

> 下面给出**架构视角的推荐默认值**（可直接进入开发）；标 ⚠️ 者为建议 owner 最终确认的点。

| # | PRD 待确认问题 | 推荐默认值（架构建议） | 是否需 owner 确认 |
|---|---------------|----------------------|------------------|
| 1 | 注册门槛 | **用户名 + 密码即可注册，无需邮箱验证**（Supabase Auth 用 `username@skillhub.local` 占位邮箱、关闭邮件确认） | ⚠️ 确认是否开放公开注册，还是仅邀请/白名单（演示级建议直接开放） |
| 2 | 内容公开范围 | **默认全员可读**（首页/发现/详情/搜索无需登录）；登录仅用于互动与后台 | ⚠️ 确认是否要对未登录者完全隐藏内容（不建议，伤传播） |
| 3 | 管理员产生方式 | **首个管理员通过 `seed.sql` 手动写入**（把 owner 自己的用户名 `role='admin'`）；后续可在后台「升级用户为管理员」或继续走 SQL | ✅ 需 owner 提供**初始管理员用户名** |
| 4 | 图片上传 | **v1 不做图片上传**，统一用外链（`link`）+ 占位图；`zip` 仅作展示名 | ⚠️ 确认 v1 不传图（P1 再启 Storage） |
| 5 | 数据量级 | 按**小规模**：几十~几百帖、数百用户；Supabase 免费 500MB 足够 | ⚠️ 确认预期规模（若上千用户/帖需关注免费额度） |
| 6 | 可用性要求 | **演示级**，容忍偶发宕机/冷启动，不承诺 SLA | ⚠️ 确认是否需生产级可用性（影响是否上付费 plan） |

**额外建议 owner 确认（非 PRD 列出但相关）：**
- 内容合规责任：虽非银行内网，仍建议 owner 明确「禁止发布内部机密/客户数据」，敏感词系统已兜底。
- 域名：是否需自定义域名（Vercel 免费送 `*.vercel.app`，自定义域名需 owner 自有域名）。

---

## 附：迁移 / 扩展路线（呼应 A.3）
- **扩规模/提可用**：Supabase 免费 → 付费 plan（仍零运维）；或把同一套 Postgres schema 迁到任意托管 Postgres。
- **图片上传（P1）**：启用 Supabase Storage，前端加 `api.uploadImage()` + 上传组件。
- **通知中心 / 相关推荐 / 链接预览（P1）**：在现有 `notifications` 表与 `listPosts` 上扩展。
- **算法推荐 / 短视频 / 关注流 / 私信（P2）**：本期暂缓，架构已预留 `profiles` 关系与 `comments/likes/favorites` 行为数据，未来可基于这些行为数据做推荐。

---
*文档结束。本架构仅做选型与设计，实现代码由工程师按任务列表落地。*
