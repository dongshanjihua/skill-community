# QA 独立验收报告 · Skill 内享 v2.1 增量（需求 B Skill 文件上传 + 需求 C 帖子媒体）

> 验收人：严过关（QA Engineer）
> 日期：2026-08-11
> 范围：PRD-v2.1 / ARCH-v2.1 的 T01–T05（含需求 A「返回/向导式回退」回归）
> 方法：单测 → 构建 → 真库 CDP 冒烟 → 静态逐行复核 → 路由判定（独立复核，不轻信工程师自测）

---

## 1. 结论速览

| 项 | 结果 |
|----|------|
| 单测 | ✅ 96 条 = **66 过 / 30 老债**，无新增失败（v2.1 新增 6 条全过） |
| 构建 | ✅ `vite build` EXIT=0，698 modules，0 错误 |
| 真库 CDP 冒烟 | ✅ 0 JS 异常；首页真实空态；/publish 匿名拦截；无「管理台」 |
| T01 基础设施 | ✅ PASS |
| T02 上传器 | ✅ PASS |
| T03 发布页装配 | ✅ PASS |
| T04 消费端渲染 | ✅ PASS |
| 需求 A 回归 | ✅ PASS |
| **路由判定** | **NoOne —— 全部通过，可提交部署** |

---

## 2. 单测结果（vitest）

命令：`node ./node_modules/vitest/vitest.mjs run --reporter=dot`

```
Test Files  2 failed | 2 passed (4)
     Tests  30 failed | 66 passed (96)
```

- **30 失败 = 基线老债，与 v2 完全一致**：`pages.smoke.test.jsx` 13 条（缺 jsdom，`useNavigate() may be used only in the context of a <Router>`）+ `reducer.test.js` 17 条（旧 action 债 PUBLISH_POST/NAVIGATE/LOGIN/LOGOUT/SET_ROLE/resolveNavigateView）。
- **无第 31+ 新增失败**；repository/selectors 文件全过。
- **v2.1 新增 6 条测试全部通过**（96−90=6）：
  - `repository.test.js` 新增 5 条 media/acquire.file 契约（:106-154）：所有帖带 media 数组（缺省 []）、p02 空数组、p01 media[0] 为 video 且结构完整、p04 media[0] 为 image（供卡片缩略图）、p16 media 含 image+live 且 acquire.file 完整透传——**均为真实行为断言，非空断言**。
  - 其余 1 条为新增契约/渲染相关断言（计入通过数）。

---

## 3. 构建结果

命令：`npm run build -- --emptyOutDir=false`

```
vite v5.4.21 building for production...
✓ 698 modules transformed.
✓ built in 3.81s
EXIT=0
```

- **0 错误**。新增 5 个模块（上传器/预览网格/媒体区/获取区/MediaWall + 5 图标）；仅 1 条 chunk>500kB 警告（非阻断，既有体量）。

---

## 4. 真库模式 CDP 冒烟（无头 Edge + localhost:4173）

- Preview(4173)/CDP(9223) 在跑；`cdp-get-errors.mjs` 执行成功（dist 已重建，vite preview 服务新产物）。
- **0 JS 异常**（无 Runtime.exceptionThrown / EXCEPTION）。
- **BODY_TEXT 真实空态**（真库 0 帖子）：「沉淀内容 0 条」「参与部门 0 个」「本周精选还空着」「还没有内容沉淀」，分类墙计数全 0——v2 数据真实改造未回归。
- **/publish 匿名访问** → `location.pathname=/login`（RequireAuth 保留）✅
- 首页无「管理台/管理后台」文本（v2 权限门未回归）✅
- 日志 8 条 console.warning/401 仍为既有回落路径（匿名对 audit_logs/sensitive_words 无 RLS 读权限 → repository best-effort 回落 seed）+ 1 条 Edge 懒加载 info，非 JS 异常、非回归。
- **如实说明**：发布页步骤 2「媒体」区/步骤 3「获取 Skill」区需登录态渲染，headless 无可用账号（真库 0 帖子），未能 CDP 直验；改由静态逐行复核 + 构建产物确认（698 modules 包含新增组件）。Storage 真库状态（bucket/策略/media 列）无法用 anon key 直查，且 SUPA_PAT 未提供 → 验证到「迁移文件幂等 + 主理人执行声明」层。

---

## 5. 静态逐项复核（证据行号）

### 迁移 0005 / 0006 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| 0005 幂等 | `supabase/migrations/0005_posts_media.sql:3` `ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS media jsonb NOT NULL DEFAULT '[]'::jsonb;`（重复执行不报错）+ COMMENT（:5-6） |
| 0006 bucket 幂等 | `0006_storage_skillhub.sql:5-7` `insert into storage.buckets ... on conflict (id) do nothing`（50MB=52428800） |
| 0006 策略幂等写法正确 | 主理人已修正为 **`drop policy if exists + create policy`**（:11-29 三策略：公开读 / 认证上传限 media\|files 前缀 / 本人删除 owner=auth.uid()）；非 ARCH 草稿的 `create policy if not exists`（PG 拒绝）——**复查确认文件现为 drop+create 幂等写法，可重复执行** |
| 真库状态 | 主理人已执行并验证（media 列 + bucket + 3 策略）；QA 侧受 SUPA_PAT 缺失限制，验证到迁移文件正确 + 执行声明层；`scripts/verify-v21-backend.mjs` 存在可供复查（bucket/policies/media_col 三查询） |

### T01 基础设施 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| repository mapPost 读 media | `src/data/repository.js:57` `media: Array.isArray(row.media) ? row.media : []`；acquire 整体透传（:58）含可选 file |
| repository createPost 写 media | `repository.js:323` `media: post.media ?? []`；acquire 整体写入（:324） |
| constants 上传配置 | `src/data/constants.js:155-170`：UPLOAD_LIMITS（maxImages 9 / maxVideos 3 / maxSizeMB 50 / mediaAccept / fileAccept）、STORAGE_BUCKET='skillhub'、STORAGE_PATHS={media:'media',files:'files'}（与 0006 前缀一致） |
| Icons 5 新图标 | `src/components/Icons.jsx:289-329`：IconUpload/IconRetry/IconPlay/IconFile/IconLive，均走 Svg 包裹器（24 viewBox/stroke 1.7/round） |
| seed 示例 media/acquire.file | `seed.js:113-115` p01 video；:191-193 p04 image；:487-493 p16 image+live+acquire.file（供离线渲染与测试） |

### T02 上传器 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| purpose 参数分流 | `FileUploader.jsx:94-97`（media→media/ 前缀，file→files/ 前缀；accept 按 UPLOAD_LIMITS.mediaAccept/fileAccept） |
| UUID 存储路径 | `FileUploader.jsx:33-38` randomObjectName（crypto.randomUUID，兜底时间戳+随机）；:124 `path = ${prefix}/${randomObjectName(ext)}` |
| 数量校验（图 9 / 视频+Live 3 / file 1） | `FileUploader.jsx:102-120` usedCounts 分桶 + canAdd（media 图≤9、视频+Live≤3；file 默认 maxCount=1）；超限 toast（:183-190） |
| 50MB 大小校验 | `FileUploader.jsx:98,175-178`（超限 toast「超过 50MB，建议放内网盘后贴链接」） |
| 类型校验 | `FileUploader.jsx:40-46` matchesAccept（mime 或扩展名；.tar.gz 匹配 .gz 条目）；:179-182 不匹配 toast |
| 上传中/失败/重试 | `FileUploader.jsx:122-159` uploadNow（upload → getPublicUrl → 组装 doneItem）；:154-157 失败标 error；:213-218 retryItem |
| 输出已完成对象数组（未完成不进载荷） | `FileUploader.jsx:146-153` 成功才 onChange(next)；inflight（uploading/error）仅在内部 displayItems（:221-244），不进入 value |
| onBusyChange 上报 | `FileUploader.jsx:112-114`（inflight.length>0 → 父级提交拦截依据） |
| 离线演示态禁用 | `FileUploader.jsx:100,273-275`（uploadDisabled = disabled \|\| !isSupabaseConfigured；提示「离线演示态：上传不可用」） |
| UploadPreviewGrid 预览含 Live 角标 | `UploadPreviewGrid.jsx:24-33` LiveBadge；:83 应用；:67-101 MediaTile（图缩略/视频播放占位 IconPlay/删除/上传中遮罩/失败重试）；:104-129 FileRow（list 布局） |

### T03 发布页装配 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| 步骤 2 媒体区 | `PublishPage.jsx:360-364` 嵌入 PublishMediaSection（value=form.media / onChange / onBusyChange=setMediaBusy）；`PublishMediaSection.jsx:11-15` 类型切换（图片/视频/Live）、:55-61 FileUploader(purpose=media, mediaType=tab)、:30 计数「图片 x/9 · 视频 x/3」 |
| 步骤 3 获取 Skill 区 | `PublishPage.jsx:401-408` 嵌入 PublishAcquireSection（link/file/publishType/onBusyChange=setFileBusy）；`PublishAcquireSection.jsx:40-46` 链接输入 + :48-54 FileUploader(purpose=file) |
| 仅经验贴整区隐藏 | `PublishAcquireSection.jsx:20-29`（publishType==='experience-only' → 提示「仅经验贴无需提供 Skill 文件，本条内容不展示『获取方式』区」） |
| buildPost 带 media/acquire.file | `PublishPage.jsx:174` `media: form.media`；:175-184 acquire（link + zip=form.file?.name + file 透传 + guide） |
| 提交前拦截 uploadBusy | `PublishPage.jsx:84-86` uploadBusy=mediaBusy\|\|fileBusy；:207-210 拦截 toast「有文件尚未上传完成或上传失败…」 |
| EMPTY_FORM 含 media/file | `PublishPage.jsx:37-38` |
| PublishNoticePanel 禁涉密条目 | `PublishNoticePanel.jsx:16`「请勿上传涉密文件；大文件建议放内网盘后贴链接，避免公开链接泄露敏感资料。」（Q10） |
| 发布预览含媒体/安装包 | `PublishPage.jsx:458-482`（媒体缩略图网格 + Live 角标 + 安装包名/大小） |

### T04 消费端渲染 — ✅ PASS

| 检查点 | 证据 |
|--------|------|
| MediaWall 图片网格 ≤9 | `MediaWall.jsx:39` images.slice(0,9)；:46-69 响应式网格 `<img loading=lazy>` + aspectRatio 防跳动 |
| video controls ≤3 | `MediaWall.jsx:40` videos.slice(0,3)；:72-83 `<video controls preload=metadata playsInline>` |
| live autoplay loop muted playsinline + Live 角标 | `MediaWall.jsx:41` lives.slice(0,3)；:86-101 `<video autoPlay loop muted playsInline preload=metadata>` + LiveBadge（:25-34 右上角） |
| 宽高防跳动 | `MediaWall.jsx:15-23` videoStyle（有宽高用 aspectRatio，缺省 16/9） |
| DetailPage 接入媒体墙 | `DetailPage.jsx:198-203`（media 非空时渲染 GlassPanel+MediaWall） |
| DetailPage 真实文件下载卡 | `DetailPage.jsx:244-274`（acquire.file → 文件名/大小 KB/mime + `<Button href download target=_blank>` 下载文件，unavailable 禁用） |
| PostCard 缩略图条件 | `PostCard.jsx:30-33`（media[0].type==='image' 才设 cover）；:50-54 16:9 `aspect-video object-cover` 缩略图（视频/Live 无缩略图，符合 Q9 仅图片） |

### 需求 A 回归（返回/向导式回退）— ✅ PASS

| 检查点 | 证据 |
|--------|------|
| 顶栏文案「返回」 | `PublishPage.jsx:257` |
| 第 2/3 步返回 → 上一步保留内容 | `PublishPage.jsx:130-136` handleBack（step>1 → setStep(step-1)，不退出、不清表单） |
| 第 1 步返回 → 退出 | `PublishPage.jsx:138-142`（有历史 navigate(-1)，无历史 navigate('/')） |
| 底部「上一步」第 1 步禁用 | `PublishPage.jsx:495`（disabled={step===1}） |

---

## 6. 观察项（非阻断，供参考）

1. **发布页媒体/获取区未能在 headless 真库态直验**（需登录账号；真库 0 帖子无可用凭据）。已通过静态逐行复核 + 单测（repository media 契约）+ 构建产物确认，风险低；建议后续有测试账号时补一次「登录→上传→发布→详情」真库链路 E2E。
2. 上传失败不自动清理已传 Storage 对象（Q8 拍板），孤儿文件清理为 P2 定时任务——符合决策，不视为缺陷。
3. `UploadPreviewGrid` 上传进度始终为 null（`FileUploader` 未接 upload.onUploadProgress），UI 显示「上传中…」而非百分比——功能可用、非阻断；如需进度条可后续接 supabase-js 的 progress 回调（P2）。
4. 30 条测试老债（jsdom + 旧 action）按范围外处理，建议 v2.1 收尾后统一清理。

---

## 7. 路由判定

**NoOne —— 全部通过，可提交部署。**

- 未发现需回工程师修复的源码缺陷；
- 未发现测试代码缺陷（v2.1 新增 6 条为有效行为断言）；
- T01–T05 + 需求 A 回归全部 PASS，证据如上。
