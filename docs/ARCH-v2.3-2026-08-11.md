# Skill 内享 · v2.3 增量 · 系统设计与任务分解（敏感词服务端校验 + 词库真写 + 统计真实）

> 文档角色：架构师（高见远 / Bob）
> 适用阶段：v2.3 增量（基于 v2.2 已上线状态，只描述变更）
> 上游输入：`docs/PRD-v2.3-2026-08-11.md`（增量，产品经理许清楚）+ `docs/ARCH-v2.2-2026-08-11.md`（架构基线，0007 guard 触发器重组版）
> 阅读对象：主理人、工程师（寇豆码）、产品经理、QA
> 范围：REQ-V23-01~04（敏感词服务端强制校验 / 词库管理真写 / 阅读量真实计数 / 评分权威聚合）
> 工作区：`D:/workbuddy-tmp/skill-community-demo/`

---

## 1. 实现方案与框架选型

### 1.1 总体原则

**沿用现有技术栈（Vite + React 18 + MUI + Tailwind + `@supabase/supabase-js`），无新增第三方依赖；沿用「RLS + 触发器 + RPC」（security definer 绕过 RLS），不使用 Edge Functions。**
本轮后端 = **1 个幂等迁移 `0008_sensitive_stats.sql`**（sensitive_hits 函数 + guard_post_write 重组 + republish_post 校验 + record_view RPC + 评分聚合触发器）；前端 = repository 3 个写函数 + AdminPage/DetailPage/PublishPage 接线。所有真写沿用「先真库成功 → 再 dispatch 本地；失败 toast + 本地不动；离线演示态保持原行为」约定。

### 1.2 已拍板决策（主理人采纳 PM 全部建议）

| 决策 | 结论 |
|------|------|
| Q1 校验字段 | title + summary + body + **tags**（用户自填文本）；link/zip 不校验（URL/文件名易误伤） |
| Q2 record_view 登录 | **无需登录**（浏览者也可 +1）；防重复刷量 P2 |
| Q3 评分聚合 | **触发器**（AFTER INSERT/UPDATE/DELETE on ratings，SECURITY DEFINER + guard 豁免）；前端本地 RATE_POST 重算保留为即时反馈，真库聚合为准 |
| Q4 阅读数展示 | 已存在（DetailPage Stat「阅读」），无需补 |
| Q5 豁免开关 | **新增独立开关 `app.rpc_system_write`**（不复用 `app.rpc_status_transition`），语义清晰 |
| Q6 词库审计 | 增删同时 INSERT audit_logs（「词库更新」，admin 写审计 RLS 已放行 + guard 自动填 actor） |
| Q7 拦截展示 | 现有 toast（createPost 错误通道带 error message）够用；Alert 高亮 P2 |
| Q8 迁移组织 | **0008 一次包含全部**（sensitive_hits + guard 改造 + republish 校验 + record_view + 评分聚合触发器 + 授权） |

### 1.3 三个实现层关键坑（PRD 已识别，设计落实）

1. **坑①：guard_post_write（0007 版）是 `security invoker`** → 若在 guard 内直接 `select sensitive_words`，普通用户上下文会因 RLS「仅管理员读取」（0003）**返回空行，校验形同虚设**。必须新建 **security definer 函数 `sensitive_hits(p_text)`** 读词库（definer 绕过 RLS），guard 调用它；授权 `revoke public + grant authenticated`（anon 无 posts INSERT 策略，无需 grant）。`is_admin` 分支与 RPC 豁免分支在最前跳过检测（admin 信任；withdraw/republish 由 RPC 内部显式校验）。
2. **坑②：record_view RPC 内 update posts 会被 guard 拦**（`new.reads is distinct from old.reads → raise`）——触发器不因 definer 跳过。RPC 内必须 `perform set_config('app.rpc_system_write','on',true)`（事务级，自动清除）走豁免。
3. **坑③：评分聚合触发器 update posts 同需 definer + 豁免**——普通用户评分的触发器上下文（invoker）会因 `new.rating_avg is distinct from old.rating_avg → raise`；聚合函数必须 `security definer` + 事务内 `set_config('app.rpc_system_write','on',true)`；同时更新 0002 兼容镜像列 `rating`，避免 repository 读到旧值。

### 1.4 架构决策

1. **豁免开关语义分离**：`app.rpc_status_transition`（0007：withdraw/republish 状态流转）与 `app.rpc_system_write`（0008：record_view 阅读计数 / 评分聚合写统计列）独立；两者都在 `guard_post_write` 最前合并判断放行。绝不在事务外设置，事务结束自动清除。
2. **republish_post 显式校验**：`republish_post` 事务内已设 `app.rpc_status_transition=on` → guard 会跳过敏感词检测 → 函数内 `update` 前必须显式调用 `sensitive_hits` 校验（title/summary/body/tags），命中 raise。
3. **评分聚合双写镜像列**：`recalc_post_rating()` 同时更新 `rating_avg`（权威列）与 `rating`（0002 repository 兼容镜像）、`rating_count`；前端 `mapPost` 已映射 `rating/ratingCount`（repository.js:50-51），聚合后自然读到真值。
4. **record_view fire-and-forget**：DetailPage mount 调 `repository.recordView(postId)`，失败静默（不 toast 打扰浏览者）；授权给 `anon, authenticated`（无需登录）。
5. **词库真写 + 审计**：`addSensitiveWord/removeSensitiveWord` 写 sensitive_words 后 INSERT audit_logs（admin 直写，RLS「仅管理员新增/删除」+「仅管理员写审计」已放行）；表 `unique(word)` 冲突 → 前端 toast「该词已在词库中」。

### 1.5 架构模式

沿用 **Provider + useReducer + selectors + repository** 分层；本轮把 AdminPage 敏感词 tab 从「本地 dispatch」升级为「repository 真写 → 成功后 dispatch」，DetailPage 新增挂载副作用（recordView），PublishPage 保持本地即时检测（体验层）+ 服务端拦截信息经 createPost 错误通道自然带出（安全边界）。

---

## 2. 文件列表（精确相对路径）

### 2.1 新建文件

| 文件 | 归属需求 | 说明 |
|------|----------|------|
| `supabase/migrations/0008_sensitive_stats.sql` | V23-01~04 | 幂等迁移：`sensitive_hits` 函数 + `guard_post_write` 重组（0007 版上加敏感词检测 + system_write 豁免）+ `republish_post` 内校验 + `record_view` RPC + ratings 聚合触发器 `recalc_post_rating` + 授权（revoke/grant） |

### 2.2 修改文件

| 文件 | 归属需求 | 改动点（行号级） |
|------|----------|------------------|
| `src/data/repository.js` | V23-01~04 | 新增 `addSensitiveWord(word)`、`removeSensitiveWord(word)`（写 sensitive_words + audit_logs，统一 `{ok,error?}`）、`recordView(postId)`（supabase.rpc，fire-and-forget 封装，返回 `{ok,error?}`） |
| `src/pages/AdminPage.jsx` | V23-02 | 敏感词 tab：ADD_SENSITIVE_WORD（:328）→ 真库先调 `addSensitiveWord` 成功再 dispatch；REMOVE_SENSITIVE_WORD（:306）→ 真库先调 `removeSensitiveWord` 成功再 dispatch；失败 toast + 本地不动；重复词 toast；按钮轻量处理中态（可选） |
| `src/pages/DetailPage.jsx` | V23-03 | mount 时调 `recordView(post.id)`（fire-and-forget，失败静默）；阅读量展示已有（Stat「阅读」）不改 |
| `src/pages/PublishPage.jsx` | V23-01 | 服务端拦截文案确认友好：现有 `showToast('发布失败，未写入服务器：' + res.error)`（:204）已带 error message；本地 `detectSensitiveWords` 即时检测保留（:124/:203） |

### 2.3 测试文件

| 文件 | 归属需求 | 说明 |
|------|----------|------|
| `src/data/repository.test.js` | 全部 | 新增 mock 测试：addSensitiveWord/removeSensitiveWord（含 unique 冲突返回 error）、recordView（rpc 调用参数） |
| `src/state/reducer.test.js` | V23-02 | 补充 ADD_SENSITIVE_WORD/REMOVE_SENSITIVE_WORD 已有行为回归（不回归即通过） |
| `src/pages/pages.smoke.test.jsx` | 全部 | 发布/详情/管理台渲染回归（敏感词 tab 真写后不回归） |

### 2.4 不改动但需复核

| 文件 | 说明 |
|------|------|
| `src/state/selectors.js` | `detectSensitiveWords` 保留（前端体验层）；无需改 |
| `src/components/PostCard.jsx` / `DetailPage.jsx` 评分 UI | 数据源已是 `post.rating/ratingCount`（mapPost 映射镜像列），聚合后自然真实；UI 不动 |
| `src/lib/useAuth.jsx` / `src/App.jsx` | 无需改 |
| `package.json` | **无新增依赖** |

---

## 3. 数据结构与接口

### 3.1 类图（Mermaid classDiagram）

```mermaid
classDiagram
    class repository {
        <<static>>
        +addSensitiveWord(word) Promise~{ok, error?}~
        +removeSensitiveWord(word) Promise~{ok, error?}~
        +recordView(postId) Promise~{ok, error?}~
        +createPost(post) Promise~{ok, post?, error?}~
    }
    class AdminPage {
        -wordBusy: Boolean
        +handleAddWord(word) Promise
        +handleRemoveWord(word) Promise
    }
    class DetailPage {
        +useEffect onMount → recordView(post.id)
    }
    class PublishPage {
        +localScan: detectSensitiveWords()  // 体验层保留
        +handleSubmit()  // 服务端拦截经 createPost error 通道
    }
    class RPCs {
        <<database functions>>
        +sensitive_hits(p_text text) text[]
        +record_view(p_post_id uuid)
        +withdraw_post(p_post_id uuid)  // 0007 已有
        +republish_post(p_post_id uuid) // 0007 已有，0008 加校验
        +recalc_post_rating() trigger    // ratings AFTER
    }
    class GuardConfig {
        <<session flag>>
        +app.rpc_status_transition  // 0007：withdraw/republish
        +app.rpc_system_write       // 0008：record_view / 评分聚合
    }

    repository --> RPCs : supabase.rpc()
    AdminPage --> repository : add/removeSensitiveWord
    DetailPage --> repository : recordView
    PublishPage --> repository : createPost
    RPCs ..> GuardConfig : set_config(...,true) 事务级豁免
    guard_post_write ..> RPCs : sensitive_hits（definer 读词库）
```

### 3.2 迁移 0008（幂等，可粘贴执行）——核心 SQL 草案

```sql
-- v2.3 REQ-V23-01~04：敏感词服务端强制校验 + 阅读量计数 + 评分权威聚合
-- 幂等：create or replace function + drop/create trigger；由主理人 Management API 执行
-- 前置：0001-0007 已执行（guard_post_write 为 0007 重组版）

-- ---------- 1. sensitive_hits：security definer 读词库（坑① 关键） ----------
create or replace function public.sensitive_hits(p_text text)
returns text[]
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_hits text[] := '{}';
  v_word text;
begin
  for v_word in select word from public.sensitive_words loop
    if position(v_word in coalesce(p_text, '')) > 0 then
      v_hits := array_append(v_hits, v_word);
    end if;
  end loop;
  return v_hits;
end;
$$;

revoke all on function public.sensitive_hits(text) from public;
grant execute on function public.sensitive_hits(text) to authenticated;
-- anon 无 posts INSERT/UPDATE 策略，不需 grant（保持最小授权）

-- ---------- 2. guard_post_write：重组（0007 版 + 敏感词检测 + system_write 豁免） ----------
create or replace function public.guard_post_write()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_hits text[];
begin
  -- 豁免分支最前：withdraw/republish（status_transition）与系统写（system_write：record_view/评分聚合）
  if current_setting('app.rpc_status_transition', true) = 'on'
     or current_setting('app.rpc_system_write', true) = 'on' then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- 敏感词检测（admin 发布跳过——is_admin 信任，见 1.4-2 说明）
    if not public.is_admin() then
      v_hits := public.sensitive_hits(
        coalesce(new.title,'') || coalesce(new.summary,'') || coalesce(new.body,'')
        || coalesce(array_to_string(new.tags, ' '), '')
      );
      if cardinality(v_hits) > 0 then
        raise exception '内容命中敏感词：%', array_to_string(v_hits, '、');
      end if;
    end if;
    -- ……（保持 0007 原 INSERT 快照逻辑：author 快照 / 强制 pending-review / 统计清零）……
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  -- 作者更新分支：先敏感词检测，再原有字段保护检查
  v_hits := public.sensitive_hits(
    coalesce(new.title,'') || coalesce(new.summary,'') || coalesce(new.body,'')
    || coalesce(array_to_string(new.tags, ' '), '')
  );
  if cardinality(v_hits) > 0 then
    raise exception '内容命中敏感词：%', array_to_string(v_hits, '、');
  end if;

  -- ……（保持 0007 原普通用户字段保护检查：status/review/统计列 raise）……
  return new;
end;
$$;

drop trigger if exists guard_post_write on public.posts;
create trigger guard_post_write
  before insert or update on public.posts
  for each row execute function public.guard_post_write();

-- ---------- 3. republish_post：update 前显式校验（其事务内已设 status_transition=on，guard 会跳过） ----------
create or replace function public.republish_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_old_status public.post_status;
  v_title text; v_actor_name text;
  v_summary text; v_body text; v_tags text[];
  v_hits text[];
begin
  perform set_config('app.rpc_status_transition', 'on', true);

  select status, title, summary, body, tags
    into v_old_status, v_title, v_summary, v_body, v_tags
  from public.posts
  where id = p_post_id and author_id = auth.uid();

  if v_old_status is null then
    raise exception '帖子不存在或不是你的内容';
  end if;
  if v_old_status not in ('rejected'::public.post_status, 'taken-down'::public.post_status) then
    raise exception '当前状态不允许重提（仅已拒绝/已下架可重提）';
  end if;

  -- 敏感词显式校验（guard 因豁免跳过，这里补上）
  v_hits := public.sensitive_hits(
    coalesce(v_title,'') || coalesce(v_summary,'') || coalesce(v_body,'')
    || coalesce(array_to_string(v_tags, ' '), '')
  );
  if cardinality(v_hits) > 0 then
    raise exception '内容命中敏感词：%', array_to_string(v_hits, '、');
  end if;

  update public.posts
     set status = 'pending-review'::public.post_status,
         review_result = null, reject_reason = null
   where id = p_post_id;

  insert into public.audit_logs (actor_id, actor_name, action, target_post_id, target_title, note)
  values (auth.uid(), coalesce(v_actor_name,''), '重提', p_post_id, v_title, '作者整改后重新提交');
end;
$$;

-- ---------- 4. record_view：阅读量 +1（坑②：definer + system_write 豁免） ----------
create or replace function public.record_view(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform set_config('app.rpc_system_write', 'on', true);  -- 事务级豁免，防 guard 拦 reads 变化
  update public.posts set reads = reads + 1 where id = p_post_id;
end;
$$;

revoke all on function public.record_view(uuid) from public;
grant execute on function public.record_view(uuid) to anon, authenticated;  -- 无需登录（Q2）

-- ---------- 5. 评分权威聚合：ratings AFTER 触发器（坑③：definer + system_write 豁免） ----------
create or replace function public.recalc_post_rating()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_post_id uuid;
  v_avg numeric;
  v_cnt integer;
begin
  v_post_id := coalesce(new.post_id, old.post_id);  -- DELETE 时 new 为 null
  perform set_config('app.rpc_system_write', 'on', true);  -- 防 guard 拦 rating_avg 变化

  select round(coalesce(avg(value), 0), 1), count(*) into v_avg, v_cnt
  from public.ratings
  where post_id = v_post_id;

  update public.posts
     set rating_avg = v_avg,
         rating = v_avg,          -- 0002 兼容镜像列，repository 读此值
         rating_count = v_cnt
   where id = v_post_id;
  return null;  -- AFTER 触发器
end;
$$;

drop trigger if exists recalc_post_rating on public.ratings;
create trigger recalc_post_rating
  after insert or update or delete on public.ratings
  for each row execute function public.recalc_post_rating();

-- 触发器函数仅由系统调用，不需对用户 grant；收紧公开执行权限
revoke all on function public.recalc_post_rating() from public;
```

### 3.3 repository 写函数契约

```js
// 词库增删（V23-02）：写 sensitive_words + audit_logs，统一 {ok,error?}
export async function addSensitiveWord(word) {
  if (!isSupabaseConfigured || !supabase || !word) return { ok: false, error: '后端未接入或参数缺失' };
  try {
    const trimmed = word.trim();
    const { data: inserted, error } = await supabase
      .from('sensitive_words').insert({ word: trimmed }).select('word').single();
    if (error) {
      // unique(word) 冲突：友好提示
      if (/duplicate key|unique/i.test(error.message || '')) {
        return { ok: false, error: `「${trimmed}」已在词库中` };
      }
      throw error;
    }
    // 审计闭环（Q6）：admin 写审计 RLS 已放行 + guard 自动填 actor
    const { error: auditErr } = await supabase.from('audit_logs').insert({
      action: '词库更新', target: trimmed, note: '新增敏感词',
    });
    return { ok: true, warn: auditErr ? '审计写入失败' : undefined };
  } catch (e) {
    console.error('[repository] addSensitiveWord 失败：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}

export async function removeSensitiveWord(word) {
  // …… delete sensitive_words where word = word → {ok} + audit_logs(移除敏感词) ……
}

// 阅读量（V23-03）：fire-and-forget 封装，失败静默（调用方决定是否 toast）
export async function recordView(postId) {
  if (!isSupabaseConfigured || !supabase || !postId) return { ok: false, error: '后端未接入' };
  try {
    const { error } = await supabase.rpc('record_view', { p_post_id: postId });
    return error ? { ok: false, error: error.message } : { ok: true };
  } catch (e) {
    console.warn('[repository] recordView 失败（已吞错，不影响阅读）：', e?.message || e);
    return { ok: false, error: e?.message || String(e) };
  }
}
```

### 3.4 前端接线

```js
// AdminPage.jsx
const handleAddWord = async () => {
  const w = newWord.trim();
  if (!w) return;
  const res = await addSensitiveWord(w);
  if (!res.ok) { showToast(res.error || '操作失败，未写入服务器', 'error'); return; }
  dispatch({ type: 'ADD_SENSITIVE_WORD', word: w });
  setNewWord('');
};
const handleRemoveWord = async (w) => {
  const res = await removeSensitiveWord(w);
  if (!res.ok) { showToast(res.error || '操作失败，未写入服务器', 'error'); return; }
  dispatch({ type: 'REMOVE_SENSITIVE_WORD', word: w });
};

// DetailPage.jsx
useEffect(() => {
  if (post?.id) { repository.recordView(post.id); }  // fire-and-forget，失败静默
}, [post?.id]);
```

---

## 4. 程序调用流程

### 4.1 时序图（Mermaid sequenceDiagram）

```mermaid
sequenceDiagram
    autonumber
    actor U as 用户
    participant PUB as PublishPage
    participant G as guard_post_write(0008版)
    participant SH as sensitive_hits(definer)
    actor A as 管理员
    participant Adm as AdminPage
    participant Repo as repository
    participant DB as Supabase(sensitive_words/audit_logs)
    actor V as 浏览者
    participant Det as DetailPage
    participant RV as record_view RPC
    actor R as 评分用户
    participant RC as recalc_post_rating(触发器)

    Note over U, DB: 流程一：发布被服务端敏感词拦截
    U->>PUB: 提交（本地检测通过，但词库在服务端已更新）
    PUB->>Repo: createPost(post)
    Repo->>DB: INSERT posts（status=pending-review）
    DB->>G: before insert 触发
    G->>SH: sensitive_hits(title||summary||body||tags)
    SH-->>G: ['内部机密']（definer 绕过 RLS 读到真词库）
    G-->>DB: raise '内容命中敏感词：内部机密'
    DB-->>Repo: error message
    Repo-->>PUB: {ok:false, error:'内容命中敏感词：内部机密'}
    PUB-->>U: toast「发布失败，未写入服务器：内容命中敏感词：内部机密」；表单保留

    Note over A, DB: 流程二：词库增删真写 + 审计
    A->>Adm: 输入新词 → 新增
    Adm->>Repo: addSensitiveWord(word)
    Repo->>DB: INSERT sensitive_words(word)
    Repo->>DB: INSERT audit_logs(词库更新, guard 自动填 actor)
    DB-->>Repo: {ok}
    Repo-->>Adm: {ok}
    Adm->>Adm: dispatch ADD_SENSITIVE_WORD；失败 toast 本地不动（重复词提示）

    Note over V, DB: 流程三：阅读量 +1（record_view）
    V->>Det: 打开详情页
    Det->>Repo: recordView(post.id)（fire-and-forget）
    Repo->>RV: supabase.rpc('record_view', {p_post_id})
    RV->>RV: set_config(app.rpc_system_write, on) 事务级豁免
    RV->>DB: update posts set reads=reads+1（guard 豁免放行）
    DB-->>Repo: ok（失败静默，不打扰浏览者）

    Note over R, DB: 流程四：评分权威聚合（触发器）
    R->>Det: 给 5 星
    Det->>Repo: ratePost(postId, userId, 5)（upsert ratings）
    DB->>RC: ratings AFTER INSERT 触发 recalc_post_rating()
    RC->>RC: set_config(app.rpc_system_write, on)
    RC->>DB: update posts rating_avg=round(avg,1), rating=同值, rating_count=count
    DB-->>Det: 详情页均分真实（下次 hydrate/本次 reducer 即时反馈并存）
```

### 4.2 关键流程说明

- **发布拦截**：本地 `detectSensitiveWords`（selectors.js）仅体验层；服务端 `guard_post_write` 是最后防线，任何 client INSERT / 作者编辑 / republish 都会被拦；错误信息含命中词（toast 自然带出）。
- **词库管理**：admin 直写（RLS 已放行）；`unique(word)` 冲突转友好提示；审计闭环（Q6）。
- **阅读量**：RPC definer + system_write 豁免；anon 也可调用（无需登录）；失败静默。
- **评分聚合**：AFTER 触发器幂等重算；`rating_avg` 与镜像 `rating` 同步更新，前端 `mapPost` 直接读到真值；本地 reducer RATE_POST 重算保留为即时反馈（低并发内部工具可接受，hydrate 后以真库为准）。

---

## 5. 任务列表（有序、含依赖、按实现顺序）

> 分组原则：T01 基础设施（0008 迁移 + repository 写函数契约）→ T02 前端接线（页面真写 + recordView + 文案）→ T03 测试收尾。T02 仅依赖 T01；T03 依赖 T01+T02 汇合。

| 任务 ID | 任务名 | 归属文件（源文件） | 依赖 | 优先级 | 验收要点 |
|---------|--------|--------------------|------|--------|----------|
| **T01** | 项目基础设施：0008 迁移（敏感词/阅读/评分聚合）+ repository 写函数 | `supabase/migrations/0008_sensitive_stats.sql`（新：sensitive_hits + guard_post_write 重组 + republish 校验 + record_view + recalc_post_rating + 授权）、`src/data/repository.js`（addSensitiveWord/removeSensitiveWord/recordView）、`src/data/repository.test.js`（写函数 mock 契约：unique 冲突、rpc 参数） | — | P0 | 0008 幂等可重复执行；sensitive_hits 对普通用户返回真词库（definer 绕过 RLS）；绕过前端直接 insert 敏感词被拒且错误含命中词；record_view 匿名可调、reads +1；评分增删改后 rating_avg/rating 镜像/rating_count 与 ratings 一致（round 1 位）；admin 审核不受影响 |
| **T02** | 前端接线：词库真写 + 阅读计数 + 拦截文案 | `src/pages/AdminPage.jsx`（敏感词增删 → add/removeSensitiveWord 成功再 dispatch，失败 toast 本地不动，重复词提示）、`src/pages/DetailPage.jsx`（mount → recordView fire-and-forget）、`src/pages/PublishPage.jsx`（服务端拦截文案确认，本地检测保留） | T01 | P0 | AdminPage 真库增删后 sensitive_words 表同步、刷新保持、重复词被拦；打开详情页 reads +1 且失败不打扰；PublishPage 被服务端拦截时 toast 含命中词 |
| **T03** | 测试与联调回归 | `src/data/repository.test.js`（词库/recordView 契约完整覆盖）、`src/state/reducer.test.js`（ADD/REMOVE_SENSITIVE_WORD 回归）、`src/pages/pages.smoke.test.jsx`（发布/详情/管理台冒烟） | T01、T02 | P1 | 单测全绿；发布被拦 → 详情阅读 +1 → 多人评分聚合手动冒烟通过；离线态行为不变；不新增测试债 |

### 任务依赖图

```mermaid
graph LR
    T01[T01 基础设施<br/>0008迁移+repository契约] --> T02[T02 前端接线<br/>Admin/Detail/Publish]
    T01 --> T03[T03 测试与联调]
    T02 --> T03[T03 测试与联调]
```

> 说明：T01 是唯一地基（0008 迁移必须先行，否则服务端不拦敏感词、record_view/聚合函数不存在）；T02 依赖 T01；T03 汇合联调。若排期紧张，T03 可降 P1 由 QA 补测。

---

## 6. 依赖包列表

**本轮无新增第三方依赖。** 沿用现有依赖：

```
- react@^18.3.1 / react-dom@^18.3.1: UI 框架
- react-router-dom@^6.30.4: 路由
- @mui/material@^5.15.20 + @emotion/react@^11.11.4 + @emotion/styled@^11.11.5: 组件库
- @supabase/supabase-js@^2.45.0: Supabase 客户端（auth/db/rpc/storage）
- tailwindcss@^3.4.4 + postcss@^8.4.38 + autoprefixer@^10.4.19: 原子样式
- vite@^5.3.1 + @vitejs/plugin-react@^4.3.1: 构建
- vitest@^4.1.10: 测试
```

---

## 7. 共享知识（跨文件约定）

- **豁免开关语义**：`app.rpc_status_transition`（0007：withdraw/republish）与 `app.rpc_system_write`（0008：record_view/评分聚合）语义分离，`guard_post_write` 最前合并判断放行；两者均事务级 `set_config(..., true)`，**绝不在事务外设置**，事务结束自动清除。
- **敏感词读取**：guard_post_write 是 `security invoker`，**必须**经 `sensitive_hits`（definer）读词库；直接 `select sensitive_words` 会因 RLS「仅管理员读取」对普通用户返回空，校验失效。
- **检测字段**：title + summary + body + tags（Q1）；link/zip 不校验；admin 与 RPC 豁免分支跳过检测（republish 内部显式校验补上）。
- **评分聚合双写**：`rating_avg`（权威）+ `rating`（0002 镜像）+ `rating_count` 同步更新；前端只读镜像（mapPost 已映射），不在客户端回写统计列。
- **词库审计**：增删 sensitive_words 后必须 INSERT audit_logs（「词库更新」），actor 由 guard 自动填，客户端不传。
- **写函数契约**：统一 `{ok, error?}`（成功可附 `warn`），失败不吞错（console.error + 显式 error）；`unique` 冲突转友好文案。
- **recordView**：fire-and-forget（调用方不 await 或失败静默），不 toast 打扰浏览者；授权 anon+authenticated（无需登录）。
- **离线演示态**：`isSupabaseConfigured=false` 时 repository 写函数返回 `{ok:false, error:'后端未接入'}`，页面走原 reducer 路径（AdminPage 本地增删词、DetailPage 不调 recordView）。
- **API 返回**：读函数失败回落 seed 不抛错；写函数显式报错。

---

## 8. 待明确事项

Q1–Q8 已由主理人按 PM 建议拍板，设计直接采用（见 1.2）。架构师补充说明：

| 项 | 说明 | 处理 |
|----|------|------|
| 0008 迁移执行 | 与 0005/0006/0007 同流程，需主理人通过 Management API 执行（SQL 已幂等：create or replace function + drop/create trigger） | 主理人执行 |
| record_view 防刷量 | 无需登录（Q2）；会话内去重/时间窗口限流 P2 | 不在本轮 |
| 词库管理 UI 处理中态 | PRD 标「可选」；T02 默认仅失败 toast，按钮禁用态可不做（减少 UI 噪音），QA 验收时确认 | 可选 |
| 服务端拦截 Alert 面板 | Q7 拍板现有 toast 够用；PublishPage Alert 高亮命中词 P2 | 不在本轮 |
| 评分即时反馈 vs 权威值 | 本地 reducer RATE_POST 重算保留（低并发可接受），hydrate 后以真库聚合为准；若后续要求严格一致再评估前端直读后刷新 | 已按 Q3 |
| 30 个老测试债 | 不在本轮范围；T03 只保证不新增回归 | 不变 |

---

> 本文档为 v2.3 增量架构设计与任务分解一体输出；工程师按 T01→T02→T03 顺序实现。三个实现层关键坑（guard invoker 需 definer 读词库、record_view 与评分聚合需 system_write 豁免）已在设计中落实为 0008 迁移草案；所有决策已按主理人拍板默认值执行。
