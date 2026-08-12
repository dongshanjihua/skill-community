# Skill 内享 · v2.1 增量 · 系统设计与任务分解（ARCH）

> 文档角色：架构师（高见远 / Bob）
> 适用阶段：v2.1 增量（基于 v2 已上线状态，只描述变更）
> 上游输入：`docs/PRD-v2.1-2026-08-11.md`（增量，产品经理许清楚）+ `docs/PRD-v2-2026-08-11.md`（基线）
> 阅读对象：主理人、工程师（寇豆码）、产品经理、QA
> 范围：需求 B（Skill 文件上传）+ 需求 C（图片/视频/Live 媒体）+ 需求 A 回归验收
> 工作区：`D:/workbuddy-tmp/skill-community-demo/`

---

## 1. 实现方案与框架选型

### 1.1 总体原则

**沿用现有技术栈（Vite + React 18 + MUI + Tailwind + `@supabase/supabase-js`），无新增第三方依赖。**
本轮唯一后端改动 = **1 个迁移文件（posts.media 列）+ 1 个 Storage 初始化脚本（bucket + RLS 策略）**，均设计为幂等、可重复执行；前端新增 1 个通用上传器组件并复用于发布页两处（媒体区 / 获取 Skill 区）。

### 1.2 已拍板决策（主理人按 PRD 默认采纳，本设计直接采用）

| 决策 | 结论 |
|------|------|
| Q1 上限 | 图片 ≤9 / 视频 ≤3 / 单文件 ≤50MB；Skill 安装包暂同 50MB，超限前端引导走外链 |
| Q2 存储可见性 | 公开读 + 认证用户上传/删自己的；**UUID 路径**缓解链接泄露；发布须知加「禁涉密、大文件走内网盘」 |
| Q3 Live | Live = 短视频（`autoplay loop muted playsinline` + Live 角标）；**不做 HEIC 实况照片解析** |
| Q4 上传区位置 | 媒体 → 步骤 2；Skill 文件 → 步骤 3（与 link 合并为「获取 Skill」区）；共用一套上传器 |
| Q5 bucket | 同一 bucket `skillhub`，路径前缀 `media/` 与 `files/` 隔离；共用上传器（参数区分用途/类型） |
| Q6 media 元素 | 带 `width`/`height`（前端读取，防布局跳动） |
| Q7 Skill 文件存储 | 扩展 `acquire.file: { url, name, size, mime }`（jsonb 自由结构，无需列迁移） |
| Q8 孤儿文件清理 | 本期不做自动清理，仅前端失败提示；P2 排定时任务 |
| Q9 卡片缩略图 | 本期做「media[0] 为图片」时 16:9 缩略图；视频/Live 缩略图 P2 |
| Q10 发布须知 | 增加「请勿上传涉密文件；大文件建议内网盘后贴链接」条目 |
| 仅经验贴 | 步骤 3「获取 Skill」区隐藏，显示提示「经验贴无需提供 Skill 文件」 |

### 1.3 架构决策

1. **上传器单一职责**：新建通用 `FileUploader`（内部管理 pending/uploading/done/error 状态机 + storage 上传 + 校验 + 预览 + 重试），通过 `purpose: 'media' | 'file'` 决定路径前缀与 accept/上限。媒体区与获取区只做薄装配，不重复上传逻辑。
2. **media 为纯数据契约**：上传器对外输出「已上传完成的对象数组」`[{type,url,name,size,mime,width,height,createdAt}]`，`PublishPage` 只负责聚合进 `createPost`；渲染侧（MediaWall / PostCard）只读 `post.media`，不感知上传过程。
3. **acquire.file 透传**：`acquire` 已是 jsonb 整体读写（`mapPost` 透传、`createPost` 整体 insert），`acquire.file` 天然兼容，**无需任何 schema 改动**，仅 repository 需补 `media` 字段映射。
4. **详情页「获取方式」区升级**：保留 link 复制 + 导入指引（演示文案），`acquire.file` 存在时渲染真实文件卡片（文件名/大小 + `<a href={url} download>`），`zip` 占位仅作离线演示兜底。
5. **离线演示态**：`isSupabaseConfigured === false` 时上传器禁用（无 storage），但 seed 中给示例帖子预置 `media` 与 `acquire.file`，保证详情页媒体墙/卡片缩略图在离线演示与单测中可见。

### 1.4 架构模式

沿用现有 **Provider + useReducer + selectors 纯函数** 模式；新增渲染组件保持「纯展示 + 受控 props」，上传器为「受控组件 + 内部异步状态」；所有 storage 调用统一走 `supabase` 实例（`supabaseClient.js`），组件不自行 createClient。

---

## 2. 文件列表（精确相对路径）

### 2.1 新建文件

| 文件 | 归属需求 | 说明 |
|------|----------|------|
| `supabase/migrations/0005_posts_media.sql` | 需求 C | 幂等：`posts` 增加 `media jsonb not null default '[]'` |
| `supabase/migrations/0006_storage_skillhub.sql` | 需求 B/C | 幂等：建 bucket `skillhub` + storage.objects RLS 策略（公开读/认证上传/本人删）+ 路径约束 |
| `src/components/upload/FileUploader.jsx` | 需求 B/C | 通用上传器（受控组件）：storage 上传、大小/数量/类型校验、预览、删除、上传中/失败/重试、Live 标识 |
| `src/components/upload/UploadPreviewGrid.jsx` | 需求 B/C | 上传预览网格：图片缩略图 / 视频占位 / Live 角标 / 删除与重试按钮（被 FileUploader 复用） |
| `src/components/publish/PublishMediaSection.jsx` | 需求 C | 发布页步骤 2「媒体（可选）」区：图/视频/Live 类型切换 + FileUploader(purpose=media) 装配 |
| `src/components/publish/PublishAcquireSection.jsx` | 需求 B | 发布页步骤 3「获取 Skill」区：链接输入 + FileUploader(purpose=file) + 仅经验贴隐藏提示 |
| `src/components/detail/MediaWall.jsx` | 需求 C | 详情页媒体墙：图片网格 / `<video controls>` / Live 循环视频 + 角标 |

### 2.2 修改文件

| 文件 | 归属需求 | 改动点 |
|------|----------|--------|
| `src/data/repository.js` | B/C | `mapPost` 增加 `media` 映射（并确认 `acquire.file` 透传）；`createPost` insert 增加 `media` 字段 |
| `src/data/constants.js` | B/C | 新增 `UPLOAD_LIMITS`（maxImages 9 / maxVideos 3 / maxSizeMB 50 / accept 列表）、`STORAGE_BUCKET='skillhub'`、`STORAGE_PATHS={media:'media',files:'files'}` |
| `src/components/Icons.jsx` | B/C | 新增 `IconUpload` / `IconRetry` / `IconPlay` / `IconFile` / `IconLive`（沿用 Svg 包裹器：24 viewBox、stroke 1.7、round） |
| `src/pages/PublishPage.jsx` | B/C | 步骤 2 嵌入 `PublishMediaSection`（form.media）；步骤 3 用 `PublishAcquireSection` 替换现 link/zip 双文本框（form.link + form.file）；`buildPost` 组装 `media` 与 `acquire.file`；`EMPTY_FORM` 增加 media/file 字段 |
| `src/pages/DetailPage.jsx` | B/C | 正文/标题下方嵌入 `<MediaWall media={post.media}/>`；「获取方式」区展示 `acquire.file` 真实下载卡片（保留 link 复制 + 导入指引） |
| `src/components/PostCard.jsx` | 需求 C | `media[0]` 为图片时渲染 16:9 缩略图（object-cover，圆角） |
| `src/components/publish/PublishNoticePanel.jsx` | Q10 | `NOTICE_ITEMS` 增加「请勿上传涉密文件；大文件建议放内网盘后贴链接」条目 |
| `src/data/seed.js` | B/C | 给示例帖子（如 p01/p16）预置 `media` 数组与 `acquire.file`（占位 URL），供离线演示与测试 |

### 2.3 不改动但需复核

| 文件 | 说明 |
|------|------|
| `src/lib/supabaseClient.js` | storage 走同一 supabase 实例；复核导出（无需改） |
| `src/lib/useAuth.jsx` | 已含 employee_no/title/joinedAt（v2 已落地），上传无需改 |
| `src/App.jsx` | 路由不变 |
| `package.json` | **无新增依赖** |

---

## 3. 数据结构与接口

### 3.1 类图（Mermaid classDiagram）

```mermaid
classDiagram
    class MediaItem {
        +String type  // 'image' | 'video' | 'live'
        +String url
        +String name
        +Number size
        +String mime
        +Number width
        +Number height
        +String createdAt
    }
    class AcquireFile {
        +String url
        +String name
        +Number size
        +String mime
    }
    class Acquire {
        +String link
        +String zip
        +AcquireFile file
        +String[] guide
    }
    class Post {
        +String id
        +String type
        +String title
        +String category
        +Object author
        +String summary
        +String[] points
        +String usage
        +String[] tags
        +Number reads
        +Number favs
        +Number rating
        +Number ratingCount
        +String status
        +Boolean hot
        +String createdAt
        +MediaItem[] media  // v2.1 新增
        +Acquire acquire
    }
    class UPLOAD_LIMITS {
        <<static data>>
        +Number maxImages = 9
        +Number maxVideos = 3
        +Number maxSizeMB = 50
        +String mediaAccept
        +String fileAccept
    }
    class STORAGE {
        <<static data>>
        +String bucket = 'skillhub'
        +String mediaPath = 'media'
        +String filesPath = 'files'
    }
    class FileUploader {
        +String purpose  // 'media' | 'file'
        +String[] accept
        +Number maxCount
        +Number maxSizeMB
        +String mediaType  // 'image'|'video'|'live'（purpose=media）
        +Array value
        +onChange(items)
        +uploadFile(file) Promise
        +removeItem(id)
        +retryItem(id)
    }
    class UploadPreviewGrid {
        +Array items
        +onRemove(id)
        +onRetry(id)
    }
    class PublishMediaSection {
        +Array value
        +onChange(items)
    }
    class PublishAcquireSection {
        +String link
        +Object file
        +String publishType
        +onLinkChange()
        +onFileChange()
    }
    class MediaWall {
        +MediaItem[] media
    }
    class repository {
        <<static>>
        +fetchPosts() Promise~Post[]~
        +createPost(post) Promise~{ok, post?, error?}~
    }
    class constants {
        <<static>>
        +UPLOAD_LIMITS
        +STORAGE_BUCKET
        +STORAGE_PATHS
    }

    Post --> MediaItem : media[]
    Post --> Acquire : acquire
    Acquire --> AcquireFile : file
    FileUploader --> UploadPreviewGrid : 渲染
    PublishMediaSection --> FileUploader : purpose='media'
    PublishAcquireSection --> FileUploader : purpose='file'
    DetailPage --> MediaWall : media
    PostCard --> MediaItem : media[0] 缩略图
    FileUploader --> STORAGE : supabase.storage.from(bucket)
    FileUploader --> UPLOAD_LIMITS : 校验
    repository --> Post : 映射/写入
```

### 3.2 数据库迁移（幂等，可粘贴执行）

**0005_posts_media.sql**

```sql
-- v2.1 需求 C：帖子媒体数组（图片/视频/Live）
-- 幂等迁移：重复执行不报错
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS media jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.posts.media IS
  '媒体数组：[{type: image|video|live, url, name, size, mime, width, height, createdAt}]';
```

**0006_storage_skillhub.sql**

```sql
-- v2.1 需求 B/C：Storage bucket + RLS 策略
-- 幂等：bucket 用 on conflict do nothing；策略用 create policy if not exists（PG15+，Supabase 满足）
-- 安全模型（Q2 拍板）：公开读 + 认证上传/删自己的；UUID 路径防泄露；禁涉密由发布须知承担

insert into storage.buckets (id, name, public, file_size_limit)
values ('skillhub', 'skillhub', true, 52428800)  -- 50MB
on conflict (id) do nothing;

-- 公开读：任何人（含 anon）可读 media/ 与 files/ 对象
create policy if not exists "skillhub 公开读"
  on storage.objects for select
  using (bucket_id = 'skillhub');

-- 认证用户上传：仅限 media/ 与 files/ 前缀
create policy if not exists "skillhub 认证上传"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'skillhub'
    and (storage.foldername(name))[1] in ('media', 'files')
  );

-- 本人删除：owner = auth.uid()
create policy if not exists "skillhub 本人删除"
  on storage.objects for delete to authenticated
  using (bucket_id = 'skillhub' and owner = auth.uid());
```

> 说明：`create policy if not exists` 需 PostgreSQL 15+（Supabase 现网满足）；若目标库版本更低，可改为先 `drop policy if exists` 再 create。bucket `public=true` + 公开 select 策略，匿名用户可通过 public URL 直接访问（符合 Q2 拍板）。

### 3.3 repository 契约扩展

```js
// mapPost 增加（acquire 已整体透传，file 天然兼容）
media: Array.isArray(row.media) ? row.media : [],

// createPost insert 增加
media: post.media ?? [],
// acquire 保持现状整体写入（含 file）：acquire: post.acquire ?? {}
```

### 3.4 上传器组件接口（核心设计）

```jsx
/**
 * 通用文件上传器（v2.1，需求 B/C 共用）
 * @param {('media'|'file')} purpose  用途：决定 storage 路径前缀（media/ 或 files/）
 * @param {string} accept             接受类型（由 UPLOAD_LIMITS 提供默认）
 * @param {number} maxCount           最大数量（media 时按类型分别限制：图 9 / 视频 3）
 * @param {number} maxSizeMB          单文件上限（默认 50）
 * @param {('image'|'video'|'live')} [mediaType] purpose='media' 时限定当前上传类型
 * @param {boolean} [showLiveBadge]   上传类型为 live 时预览展示「Live」角标
 * @param {Array} value               已上传完成对象数组（受控，元素为 MediaItem 或 AcquireFile）
 * @param {Function} onChange(items)  变更回调
 *
 * 内部状态机：pending → uploading（进度）→ done | error（可重试）
 * 上传路径：`${purpose==='media'?'media':'files'}/${crypto.randomUUID()}${ext}`
 * 成功后写入 { url: getPublicUrl(path), name, size, mime, width?, height?, type, createdAt }
 */
```

关键实现约定：
- 上传用 `supabase.storage.from('skillhub').upload(path, file, { cacheControl: '3600', upsert: false })`；成功后用 `getPublicUrl(path).data.publicUrl`。
- 图片/视频宽高读取（Q6）：图片用 `new Image()` 读 `naturalWidth/Height`；视频用 `document.createElement('video')` 读 `videoWidth/Height`（best-effort，读取失败不阻塞上传）。
- 数量校验按类型分桶：`images.length <= 9 && videos.length <= 3`（live 计入 video 桶）；超限 toast 提示。
- 大小校验：单文件 ≤50MB，超限 toast 提示「超过 50MB，建议放内网盘后贴链接」。
- 上传失败不自动清理已传对象（Q8），仅 UI 显示失败 + 重试按钮。

### 3.5 渲染侧接口

```jsx
// MediaWall（详情页）
MediaWall({ media })  // 按类型渲染：
//  image → 响应式网格（≤9 图，<img loading="lazy">）
//  video → <video controls preload="metadata" style={{width,height}}>
//  live  → <video autoPlay loop muted playsInline style={{width,height}}> + 右上角「Live」角标

// PostCard 缩略图（Q9）
const cover = Array.isArray(post.media) ? post.media.find((m) => m.type === 'image') : null;
// cover 存在 → 标题上方渲染 <div className="aspect-video overflow-hidden rounded-m16"><img className="h-full w-full object-cover" src={cover.url}/></div>
```

---

## 4. 程序调用流程

### 4.1 时序图（Mermaid sequenceDiagram）

```mermaid
sequenceDiagram
    autonumber
    actor U as 用户
    participant PUB as PublishPage
    participant MS as PublishMediaSection
    participant AS as PublishAcquireSection
    participant FU as FileUploader
    participant SB as Supabase Storage(bucket skillhub)
    participant Repo as repository
    participant DB as Supabase posts(触发器)
    participant Ctx as AppContext
    participant Det as DetailPage
    participant MW as MediaWall

    Note over U, Ctx: 流程一：上传 + 发布（媒体/文件）
    U->>PUB: 步骤2 打开「媒体」区
    U->>MS: 选择图片/视频/Live（多选）
    MS->>FU: onChange(selectedFiles)
    FU->>FU: 校验（数量 9/3、大小 50MB、类型 accept）
    FU->>SB: upload('media/{uuid}.jpg', file)
    SB-->>FU: { path } → getPublicUrl → MediaItem{url,name,size,mime,width,height,type}
    FU-->>MS: value 更新（含上传中/失败/重试状态）
    U->>PUB: 下一步 → 步骤3「获取 Skill」区
    U->>AS: 贴链接 或 选择安装包/ZIP
    AS->>FU: onChange(selectedFile) → upload('files/{uuid}.zip')
    SB-->>AS: AcquireFile{url,name,size,mime}
    U->>PUB: 点「+ 发布」
    PUB->>PUB: buildPost() 组装 media[] + acquire.file
    PUB->>Repo: createPost({...post, media, acquire:{link, zip, file}})
    Repo->>DB: insert posts (media jsonb, acquire jsonb, status='pending-review')
    DB-->>Repo: guard_post_write 快照作者/强制待审（media 原样入库）
    Repo-->>PUB: {ok:true, post}
    PUB->>Ctx: dispatch PUBLISH_POST → toast 成功 → 清空表单

    Note over U, Ctx: 流程二：详情页媒体渲染 + 获取文件
    Det->>MW: <MediaWall media={post.media}/>
    MW-->>Det: image 网格 / video controls / live 循环+角标
    Det->>Det: 获取区展示 acquire.file（文件名/大小 + 下载链接）
    U->>Det: 点击文件下载 → <a href={acquire.file.url} download>（公开读直链）

    Note over U, Ctx: 流程三：卡片缩略图
    PostCard->>PostCard: cover = media.find(type==='image')
    PostCard-->>U: 16:9 缩略图（无则维持现状）
```

### 4.2 关键流程说明

- **上传时机**：选文件即上传（非提交时统一上传），提交时只带「已完成」对象；未完成（uploading/error）时 `handleSubmit` 拦截提示「有文件尚未上传完成/失败，请重试或移除」。
- **失败处理**：上传失败保留表单（不丢内容），UI 显示错误 + 重试；已上传成功的对象不清理（Q8 约定），下轮定时任务处理孤儿。
- **仅经验贴**：`publishType === 'experience-only'` 时步骤 3 不渲染 `PublishAcquireSection`，替换为提示面板「经验贴无需提供 Skill 文件」。

---

## 5. 任务列表（有序、含依赖、按实现顺序）

> 分组原则：T01 基础设施（迁移 + 数据契约 + 共享配置）→ T02 上传器 → T03 发布端装配 → T04 消费端渲染 → T05 测试收尾；T04 仅依赖 T01 可与 T02/T03 并行。

| 任务 ID | 任务名 | 归属文件（源文件） | 依赖 | 优先级 | 验收要点 |
|---------|--------|--------------------|------|--------|----------|
| **T01** | 项目基础设施：迁移 0005/0006 + repository 契约 + 共享配置 + 图标 | `supabase/migrations/0005_posts_media.sql`（新）、`supabase/migrations/0006_storage_skillhub.sql`（新）、`src/data/repository.js`（mapPost.media + createPost.media）、`src/data/constants.js`（UPLOAD_LIMITS/STORAGE_BUCKET/STORAGE_PATHS）、`src/components/Icons.jsx`（IconUpload/IconRetry/IconPlay/IconFile/IconLive）、`src/data/seed.js`（示例 media/acquire.file）、`package.json`（复核无新增） | — | P0 | 0005/0006 可重复执行不报错；bucket 建出且策略生效（anon 可读、认证可传 media|files、本人可删）；mapPost 返回 media 数组、createPost 写入 media；seed 示例帖子带 media/acquire.file 供离线渲染 |
| **T02** | 通用上传器组件（FileUploader + 预览网格） | `src/components/upload/FileUploader.jsx`（新）、`src/components/upload/UploadPreviewGrid.jsx`（新） | T01 | P0 | 多选、预览（图/视频/Live 角标）、删除、上传中/失败/重试、数量（9/3）与大小（50MB）校验、UUID 路径上传至 skillhub 对应前缀 |
| **T03** | 发布页装配：媒体区 + 获取 Skill 区 + 发布须知 | `src/components/publish/PublishMediaSection.jsx`（新）、`src/components/publish/PublishAcquireSection.jsx`（新）、`src/pages/PublishPage.jsx`（嵌入两区 + buildPost 组装 media/acquire.file + 仅经验贴隐藏获取区）、`src/components/publish/PublishNoticePanel.jsx`（Q10 新增条目） | T01、T02 | P0 | 步骤2 可选媒体区（图/视频/Live 混合）；步骤3 链接 + 真实 zip/安装包上传 + 已选列表；仅经验贴显示「无需文件」提示；提交真库含 media 与 acquire.file；未完成上传拦截提交 |
| **T04** | 消费端渲染：详情媒体墙 + 卡片缩略图 + 获取文件 | `src/components/detail/MediaWall.jsx`（新）、`src/pages/DetailPage.jsx`（嵌入 MediaWall + 获取区真实文件卡片）、`src/components/PostCard.jsx`（media[0] 图片 16:9 缩略图） | T01 | P0 | 详情页按类型正确渲染（图网格 / video controls / live 循环 + 角标）；有 acquire.file 显示可下载文件；卡片有缩略图（图片帖） |
| **T05** | 测试与联调回归 | `src/data/repository.test.js`（media/acquire.file 映射测试）、`src/state/selectors.test.js`（如无新增选择器可补 media 相关断言）、`src/pages/pages.smoke.test.jsx`（发布页/详情页渲染回归） | T03、T04 | P1 | 单测覆盖 repository media 映射与 createPost 载荷；发布→详情→卡片链路冒烟通过；无回归 |

### 任务依赖图

```mermaid
graph LR
    T01[T01 基础设施<br/>迁移+契约+配置] --> T02[T02 上传器]
    T02 --> T03[T03 发布页装配]
    T01 --> T04[T04 消费端渲染]
    T03 --> T05[T05 测试与联调]
    T04 --> T05
```

> 说明：T01 是唯一地基（迁移先行，否则 createPost 写 media 会因列不存在失败）；T02/T03 与 T04 构成两条并行链，最终在 T05 汇合联调。

---

## 6. 依赖包列表

**本轮无新增第三方依赖。** 沿用现有依赖：

```
- react@^18.3.1 / react-dom@^18.3.1: UI 框架
- react-router-dom@^6.30.4: 路由
- @mui/material@^5.15.20 + @emotion/react@^11.11.4 + @emotion/styled@^11.11.5: 组件库
- @supabase/supabase-js@^2.45.0: Supabase 客户端（含 storage 上传 API）
- tailwindcss@^3.4.4 + postcss@^8.4.38 + autoprefixer@^10.4.19: 原子样式
- vite@^5.3.1 + @vitejs/plugin-react@^4.3.1: 构建
- vitest@^4.1.10: 测试
```

---

## 7. 共享知识（跨文件约定）

- **上传器契约**：`FileUploader` 对外输出「已完成对象数组」（`{url,name,size,mime,width?,height?,type,createdAt}`），组件内部持有 pending/uploading/error 状态；父组件只消费 value 数组，未完成项不进入提交载荷。
- **存储路径**：`purpose='media'` → `media/{uuid}.{ext}`；`purpose='file'` → `files/{uuid}.{ext}`；bucket 常量 `skillhub` 统一从 `constants.js` 读取，禁止硬编码字符串。
- **文件名**：一律用 `crypto.randomUUID()` 生成存储对象名（不保留原始文件名，防猜测/防覆盖）；原始文件名仅存于元数据 `name` 字段用于展示。
- **大小/数量限制**：`UPLOAD_LIMITS`（maxImages 9 / maxVideos 3 / maxSizeMB 50）为唯一校验来源；Live 计入 video 桶（≤3）。
- **media 元素类型**：`'image' | 'video' | 'live'`；渲染规则：image → `<img>`；video → `<video controls>`；live → `<video autoPlay loop muted playsInline>` + 「Live」角标；均带 width/height 防布局跳动。
- **repository 契约**：`mapPost` 返回 `media` 数组（缺省 `[]`）与 `acquire`（含可选 `file`）；`createPost` 写 `media` 与 `acquire`（jsonb 整体写入）；作者快照/状态仍由 `guard_post_write` 触发器覆盖，客户端不可信。
- **发布须知**：`PublishNoticePanel` 的 `NOTICE_ITEMS` 已含「禁涉密、大文件走内网盘」条目；任何涉及公开链接/上传的提示文案统一收口到该面板。
- **离线演示态**：`isSupabaseConfigured === false` 时上传器禁用（storage 不可用），依赖 seed 预置 media/acquire.file 完成渲染展示与单测。
- **失败处理**：上传失败不自动删已传对象（Q8），仅 UI 提示 + 重试；孤儿清理 P2 定时任务。
- **图标**：新增图标必须走 `Icons.jsx` 的 `Svg` 包裹器（24 viewBox、stroke 1.7、strokeLinecap/join round、currentColor）。
- **API 返回**：repository 写函数统一 `{ ok, data?, error? }`；读函数失败回落 seed 不抛错。

---

## 8. 待明确事项

本轮 10 个待确认问题（Q1–Q10）**已全部由主理人拍板**（见 1.2 表），设计直接采用，无阻塞项。剩余说明：

| 项 | 状态 | 备注 |
|----|------|------|
| 需求 A（返回/向导式回退） | ✅ 工程师已实现 | 本设计仅将其列入 T05 回归验收，不重复设计 |
| Q8 孤儿文件清理 | 延后 P2 | 本期仅前端失败提示；定时任务（枚举 storage.objects 对比 posts.media/acquire.file 中引用）下轮排 |
| Q9 视频/Live 缩略图 | 延后 P2 | 本期仅图片缩略图；视频首帧截图方案（如 ffmpeg.wasm 或服务端抽帧）下轮评估 |
| 迁移执行 | ⚠️ 需主理人执行 | 0005/0006 与 0004 一致，由主理人通过 Management API 在用户库执行（SQL 已幂等可重复） |
| storage RLS 版本 | ⚠️ 依赖 PG15+ | `create policy if not exists` 需 PG15+；Supabase 现网满足；若遇低版本改 drop+create |

---

> 本文档为 v2.1 增量架构设计与任务分解一体输出；工程师按 T01→T02→T03 / T01→T04→T05 顺序实现（T04 与 T02/T03 并行）。所有决策已按主理人拍板默认值落实，无待用户截图项。
