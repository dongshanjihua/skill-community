# Supabase 数据库接入说明

## 执行顺序

用户创建 Supabase 项目后，依次执行：

1. `migrations/0001_init.sql`
2. `migrations/0002_contract_alignment.sql`
3. `migrations/0003_rls_hardening.sql`
4. `seed.sql`
5. 在 Authentication 创建管理员账号后执行 `seed-admin.sql`

当前阶段不要把离线 `src/data/seed.js` 的 `p01`、`d01` 等字符串 ID 导入数据库。真库主键统一由 PostgreSQL 生成 UUID，业务对象之间只保存 UUID 外键。

## repository 兼容契约

- `posts` 保留 0001 的权威字段，同时增加 `type`、`author_name`、`author_dept`、`points`、`favs`、`rating`、`hot`、`acquire` 兼容列。
- `comments.user_id` 和 `comments.created_at` 是身份、时间权威字段；`author_name`、`author_dept`、`at` 仅为展示兼容字段，`mine` 必须由前端根据当前用户派生，数据库不保存。
- `reviews` 是基于 `comments + posts` 的 `security_invoker` 只读视图，读取继续受基础表 RLS 约束。
- 权威审计表为 `audit_logs`；`audit_log` 仅是旧 repository 的 `security_invoker` 只读兼容视图。
- `notifications.at` 兼容 repository，`created_at` 仍是权威时间。

## 必须通过 RPC 或 Edge Function 落地的写入

现有 repository 的部分直写只适用于离线演示，真库接入前必须改为服务端流程：

- 发布帖子：repository 当前会传离线字符串 `id`，且没有可靠的 `author_id`。服务端应忽略客户端 ID，以 `auth.uid()` 设置作者、执行敏感词二次校验，并强制进入 `pending-review`。
- 撤回与重提：RLS 无法表达安全的列级状态机。必须由 RPC/Edge Function 只允许 `pending-review/rejected/removed` 之间的指定转换。
- 审核、拒绝、下架：必须原子更新帖子审核字段，同时追加 `audit_logs` 并创建个人通知或管理员广播。
- 统计字段：`reads`、`favs_count/favs`、`rating_avg/rating`、`rating_count`、`hot` 不接受普通帖子更新；收藏、评分变化应由数据库函数/触发器聚合。
- 评论：repository 当前未传 `user_id`，数据库虽提供 `auth.uid()` 默认值并覆盖作者快照，但真库接入时仍应移除 `mine` 写入并从 `created_at` 派生显示时间。
- 草稿：repository 当前会传离线字符串 ID 且未显式传 `user_id`。服务端/客户端应省略 ID，让数据库生成 UUID；`user_id` 使用 `auth.uid()` 默认值。
- 通知已读：当前 RLS 仅保证通知仍归本人，不能只靠 RLS 限制“只改 unread”。建议提供 `mark_notification_read(notification_id)` RPC，避免客户端改标题、正文等字段。
- profiles：触发器已阻止普通用户修改 `role/username/email/id/created_at`；生产环境仍建议只授予普通用户 `display_name/dept/title` 三列 UPDATE 权限。

## 敏感词策略

本阶段选择“数据库词库仅管理员读取”。普通前端继续使用本地常量即时提示，但这不是安全边界；所有发布和重提必须在 RPC/Edge Function 中读取数据库词库并做服务端二次校验。`service_role` 只能保存在服务端，禁止写入 Vite 环境变量或浏览器代码。
