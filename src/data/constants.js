/**
 * 静态配置常量（非 mock 业务数据）。
 * ------------------------------------------------------------
 * 原 mockData.js 中的「配置 / 展示类」内容统一搬到这里，组件从此处导入，
 * 不再依赖已删除的 mockData。这些值是常量配置，与后端是否接入无关。
 *
 * 业务数组（POSTS / COMMENTS / ...）与当前用户 CURRENT_USER 请见 seed.js，
 * 由 repository.js 在数据访问层统一读取与兜底。
 */
import {
  IconBolt,
  IconChart,
  IconRobot,
  IconPalette,
  IconDoc,
  IconShieldCheck,
  IconSpark,
  IconSprout,
  IconBox,
} from '../components/Icons.jsx';

/** 社区管理员（演示授予）资料 */
export const ADMIN_PROFILE = {
  name: '张三',
  dept: '科技部',
  roleLabel: '社区管理员（演示授予）',
};

/** 分类列表（用于发布页下拉、发现页筛选、首页分类墙） */
export const CATEGORIES = [
  '效率工具',
  '数据分析',
  '自动化脚本',
  '设计素材',
  '文档模板',
  '安全合规',
  'AI 提效',
  '新人指南',
];

/** 分类元数据：图标（自绘 SVG 组件，REQ-P1-03）+ 色调（MUI tone 名） */
export const CATEGORY_META = {
  效率工具: { icon: IconBolt, tone: 'cyan' },
  数据分析: { icon: IconChart, tone: 'cyan' },
  自动化脚本: { icon: IconRobot, tone: 'gold' },
  设计素材: { icon: IconPalette, tone: 'gold' },
  文档模板: { icon: IconDoc, tone: 'cyan' },
  安全合规: { icon: IconShieldCheck, tone: 'gold' },
  'AI 提效': { icon: IconSpark, tone: 'cyan' },
  新人指南: { icon: IconSprout, tone: 'gold' },
};

/** 未知分类兜底图标（替代 emoji「📦」） */
export const CATEGORY_FALLBACK_ICON = IconBox;

/** 基础敏感词库（管理员可在后台继续增删，运行时以 state.sensitiveWords 为准） */
export const SENSITIVE_WORDS = [
  '内部机密',
  '绝密',
  '客户身份证',
  '外泄',
  '破解',
  '私自售卖',
  '绕过审批',
];

/** 内容状态元数据：标签 + 色调 + 说明 */
export const STATUS_META = {
  normal: { label: '正常', tone: 'cyan', desc: '已通过审核，全员可见' },
  'pending-review': { label: '待审核', tone: 'warning', desc: '已提交，等待管理员处理' },
  rejected: { label: '已拒绝', tone: 'danger', desc: '审核未通过，作者可修改后重提' },
  removed: { label: '已撤回', tone: 'muted', desc: '作者主动撤回，前台不可见' },
  'taken-down': { label: '已下架', tone: 'danger', desc: '管理员下架，前台不可见' },
};

/* ------------------------------------------------------------------
 * 首页右侧栏静态展示内容（纯字面量，不依赖 POSTS，仅作展示态）
 * ------------------------------------------------------------------ */

/** ③ 热门标签（展示态，不参与筛选） */
export const HOME_TAGS = [
  '周报',
  '数据分析',
  '自动化',
  '合规报送',
  '新人指南',
  '设计素材',
  '安全边界',
  'AI 提效',
];

/** ④ 安全与边界提示 */
export const HOME_SAFETY_NOTE =
  '社区不托管、不安装、不运行 Skill，仅做获取导航；内容均为本地虚构样例，非真实接口数据。';

/** 演示路线：7 步领导演示闭环 */
export const DEMO_STEPS = [
  {
    id: 1,
    view: 'home',
    title: '了解社区定位',
    desc: '一句话讲清「Skill 内享」是什么：把散落在各部门的工具、脚本、经验，沉淀成可检索、可复用、可评价的公共资产。',
    highlight: '首页 · 品牌区与分类导航',
  },
  {
    id: 2,
    view: 'discover',
    title: '搜索一个 Skill',
    desc: '输入关键词实时过滤，配合分类筛选与排序，演示「找得到」这件事。顺便展示搜索无结果的边界态。',
    highlight: '发现页 · 搜索 / 筛选 / 排序',
  },
  {
    id: 3,
    view: 'detail',
    title: '看详情与获取方式',
    desc: '进入详情页，展示正文结构与三种获取导航（复制链接 / 下载 ZIP / 导入指引）。社区只做导航，不托管运行。',
    highlight: '详情页 · 获取方式区',
  },
  {
    id: 4,
    view: 'detail',
    title: '收藏并打分',
    desc: '点击收藏、给出星级、写一条评价，演示「用完有反馈」的正循环，这是内容质量能自然沉淀的关键。',
    highlight: '详情页 · 互动区与评论区',
  },
  {
    id: 5,
    view: 'publish',
    title: '发布一条经验',
    desc: '填写表单提交，展示敏感词自动拦截；正常内容提交后进入待审核，并出现在「我的发布」。',
    highlight: '发布页 · 表单与敏感词拦截',
  },
  {
    id: 6,
    view: 'admin',
    title: '管理后台审核',
    desc: '切换管理员身份，在待审队列里通过 / 拒绝 / 下架，操作实时反映到前台内容与审计日志。',
    highlight: '管理后台 · 审核队列',
  },
  {
    id: 7,
    view: 'status',
    title: '总结推广价值',
    desc: '用状态总览一屏看完全部 UI 状态覆盖，说明方案完整度；再回到首页收尾，讲清推广节奏与下一步。',
    highlight: '状态总览 · 全状态一览',
  },
];

/* ------------------------------------------------------------------
 * v2.1 上传 / 存储共享配置（Q1/Q5 拍板：图片 9 / 视频 3 / 单文件 50MB；
 * 同一 bucket skillhub，路径前缀 media/ 与 files/ 语义隔离）
 * ------------------------------------------------------------------ */

/** 上传限制（唯一校验来源） */
export const UPLOAD_LIMITS = {
  maxImages: 9,
  maxVideos: 3,
  maxSizeMB: 50,
  mediaAccept: 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm',
  fileAccept: '.zip,.rar,.7z,.tar,.gz,.tar.gz,.exe,.dmg,.pkg,.msi',
};

/** Supabase Storage bucket 名 */
export const STORAGE_BUCKET = 'skillhub';

/** Storage 路径前缀（与 0006 迁移的策略前缀保持一致） */
export const STORAGE_PATHS = {
  media: 'media',
  files: 'files',
};

/* ------------------------------------------------------------------
 * v2.4 阅读防刷常量（与 0009 迁移后端 interval '5 minutes' 保持一致，唯一来源）
 * ------------------------------------------------------------------ */

/** 阅读去重窗口：5 分钟（毫秒） */
export const VIEW_DEDUP_WINDOW_MS = 5 * 60 * 1000;

/** localStorage 标记 key 前缀：skillhub.viewed.{postId} */
export const VIEW_DEDUP_KEY_PREFIX = 'skillhub.viewed.';
