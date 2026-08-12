import React, { useMemo, useState } from 'react';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import GlassPanel from '../components/GlassPanel.jsx';
import { Tag } from '../components/StatusChip.jsx';
import { IconArrowLeft, IconShield } from '../components/Icons.jsx';
import PublishTypeTabs, { publishTypeLabel } from '../components/publish/PublishTypeTabs.jsx';
import AutoRecordPanel from '../components/publish/AutoRecordPanel.jsx';
import PublishNoticePanel from '../components/publish/PublishNoticePanel.jsx';
import PublishMediaSection from '../components/publish/PublishMediaSection.jsx';
import PublishAcquireSection from '../components/publish/PublishAcquireSection.jsx';
import { useApp, detectSensitiveWords } from '../state/AppContext.jsx';
import { publishTypeToPostType } from '../state/selectors.js';
import { useAuth } from '../lib/useAuth.jsx';
import { CATEGORIES, CATEGORY_META } from '../data/constants.js';
import { createPost, saveDraft, removeUploadedFiles } from '../data/repository.js';
import { uid, today } from '../utils/format.js';

/**
 * 发布页（v2.6 REQ-V26-03）：2 步式（类型 → 填写并确认）+ 确认区在 Step 2 底部。
 * 提交复用 repository.createPost 真写落 pending-review；离线演示态走本地 PUBLISH_POST。
 */

const EMPTY_FORM = {
  publishType: 'share',
  title: '',
  skillName: '',
  summary: '',
  category: '效率工具',
  body: '',
  link: '',
  tags: '',
  media: [], // v2.1：已完成 MediaItem 数组
  file: null, // v2.1：已完成 AcquireFile（skill 安装包）
};

const STEPS = [
  { n: 1, label: '选择发布类型' },
  { n: 2, label: '填写并确认' },
];

function StepIndicator({ step }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {STEPS.map((s, i) => {
        const active = step === s.n;
        const done = step > s.n;
        return (
          <React.Fragment key={s.n}>
            {i > 0 ? <span className="sub text-xs">→</span> : null}
            <span
              className="rounded-full px-3 py-1 text-[13px] font-semibold transition-all"
              style={{
                background: active
                  ? 'rgba(122,174,192,0.30)'
                  : done
                    ? 'rgba(122,174,192,0.14)'
                    : 'rgba(255,255,255,0.5)',
                color: active ? '#2F6274' : done ? '#3D6E7F' : '#7A8B93',
                boxShadow: active ? 'inset 0 0 0 1px rgba(122,174,192,0.5)' : 'none',
              }}
            >
              {s.n}. {s.label}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
}

export default function PublishPage() {
  const { state, dispatch, showToast, navigate, isSupabaseConfigured } = useApp();
  const { user: authUser } = useAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [step, setStep] = useState(1);
  const [touched, setTouched] = useState(false);
  // v2.1：媒体区 / 获取区是否存在未完成或失败的上传（提交拦截依据）
  const [mediaBusy, setMediaBusy] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const uploadBusy = mediaBusy || fileBusy;

  // 真库模式取 useAuth 身份；离线演示态回落 state.user（seed 张三）。
  const identity = authUser || {
    name: state.user?.name || '',
    display_name: state.user?.name || '',
    username: '',
    dept: state.user?.dept || '',
    employee_no: state.user?.employee_no || '',
    role: state.user?.role || 'user',
  };

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const scanned = useMemo(
    () => detectSensitiveWords(`${form.title} ${form.summary} ${form.body}`, state.sensitiveWords),
    [form.title, form.summary, form.body, state.sensitiveWords]
  );

  const errors = {
    title: touched && !form.title.trim() ? '请填写帖子标题' : '',
    summary: touched && !form.summary.trim() ? '请填写一句话用途' : '',
    body: touched && form.body.trim().length < 20 ? '正文至少写 20 个字，方便别人判断是否适用' : '',
  };

  const hasBasicError = !form.title.trim() || !form.summary.trim() || form.body.trim().length < 20;

  /** v2.6：返回逻辑 —— step 2 → 回到 step 1（保留已填内容）；step 1 → 退出发布页 */
  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const buildPost = () => {
    const points = form.body
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 6);
    // Skill 名称并入 tags 首项
    const tags = [
      form.skillName.trim(),
      ...form.tags
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
    ]
      .filter(Boolean)
      .slice(0, 4);
    const usage =
      form.link.trim() || form.file
        ? '通过下方「获取」区提供的链接或安装包获取，请按 README 准备运行环境。'
        : '本条内容暂无外部资源，获取方式为占位链接。';
    return {
      id: uid('p'),
      type: publishTypeToPostType(form.publishType),
      title: form.title.trim(),
      category: form.category,
      summary: form.summary.trim(),
      points: points.length ? points : [form.body.trim()],
      usage,
      tags,
      media: form.media,
      acquire: {
        link: form.link.trim() || 'https://gitlab.internal.demo/skill-hub/new-submission',
        zip: form.file?.name || 'new-submission.zip',
        ...(form.file ? { file: form.file } : {}),
        guide: [
          '点击「复制链接」，在内网 GitLab 打开对应仓库。',
          '按 README 准备运行环境（社区不代为安装）。',
          '按注释修改配置后在本地试跑。',
        ],
      },
      author: { name: identity?.name || identity?.display_name || '', dept: identity?.dept || '' },
      reads: 0,
      favs: 0,
      rating: 0,
      ratingCount: 0,
      status: 'pending-review',
      hot: false,
      createdAt: today(),
    };
  };

  const handleSubmit = async () => {
    setTouched(true);
    if (hasBasicError) {
      showToast('还有必填项没写完，请检查表单', 'error');
      return;
    }
    if (scanned.length > 0) {
      dispatch({ type: 'PUBLISH_BLOCKED', words: scanned });
      return;
    }
    // v2.1：有未完成/失败上传时拦截提交
    if (uploadBusy) {
      showToast('有文件尚未上传完成或上传失败，请等待完成或重试/移除后再提交', 'warning');
      return;
    }

    const post = buildPost();

    if (isSupabaseConfigured) {
      const res = await createPost(post);
      if (!res.ok) {
        const toClean = [
          ...(form.media || []).map((m) => m.storagePath || m.url),
          form.file ? form.file.storagePath || form.file.url : null,
        ].filter(Boolean);
        if (toClean.length) {
          removeUploadedFiles(toClean);
          showToast(`发布失败：${res.error || '未写入服务器，未知错误'}（已清理本次上传文件）`, 'error');
        } else {
          showToast('发布失败：' + (res.error || '未写入服务器，未知错误'), 'error');
        }
        return;
      }
      dispatch({ type: 'PUBLISH_POST', post: res.post });
    } else {
      dispatch({ type: 'PUBLISH_POST', post });
    }
    setForm(EMPTY_FORM);
    setTouched(false);
    setStep(1);
  };

  const goBack = () => {
    if (step > 1) setStep(step - 1);
  };

  // v2.2：补回「存为草稿」
  const handleSaveDraft = async () => {
    if (uploadBusy) {
      showToast('有文件尚未上传完成或上传失败，请先等待或移除', 'warning');
      return;
    }
    const draft = {
      title: form.title.trim() || '未命名草稿',
      category: form.category,
      type: publishTypeToPostType(form.publishType),
      summary: form.summary.trim(),
      body: form.body,
      usage: '',
      link: form.link,
      zip: form.file?.name || '',
      tags: [],
      words: form.body.trim().length,
    };
    if (!isSupabaseConfigured) {
      dispatch({ type: 'SAVE_DRAFT', title: draft.title, category: draft.category, postType: draft.type, words: draft.words });
      return;
    }
    const res = await saveDraft(draft);
    if (!res.ok) {
      showToast('草稿保存失败，未写入服务器：' + (res.error || '未知错误'), 'error');
      return;
    }
    dispatch({ type: 'SAVE_DRAFT', title: res.draft.title, category: res.draft.category, postType: res.draft.type, words: res.draft.words });
  };

  return (
    <div className="fade-up flex flex-col gap-5">
      {/* v2.6：顶栏仅「返回」+ 标题，去掉「发布」按钮 */}
      <div
        className="sticky top-[72px] z-20 flex items-center justify-between gap-3 rounded-m24 px-4 py-3"
        style={{ background: 'rgba(227,244,248,0.92)', backdropFilter: 'blur(12px)' }}
      >
        <Button
          startIcon={<IconArrowLeft size={17} />}
          onClick={handleBack}
          sx={{ color: '#3D6E7F', minWidth: 0 }}
        >
          返回
        </Button>
        <h1 className="ink m-0 text-lg font-bold sm:text-xl">发布分享</h1>
        {/* 占位保持居中 */}
        <span style={{ width: 64 }} />
      </div>

      <StepIndicator step={step} />

      <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
        {/* 主区域：步骤内容 */}
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {step === 1 ? (
            <GlassPanel radius={28} className="p-6 sm:p-7">
              <p className="ink m-0 mb-4 text-[15px] font-bold">选择发布类型</p>
              <PublishTypeTabs
                value={form.publishType}
                onChange={(v) => setForm((f) => ({ ...f, publishType: v }))}
              />
            </GlassPanel>
          ) : null}

          {step === 2 ? (
            <>
              <GlassPanel radius={28} className="p-6 sm:p-7">
                <p className="ink m-0 mb-4 text-[15px] font-bold">基本信息</p>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <TextField
                    label="帖子标题 *"
                    fullWidth
                    value={form.title}
                    onChange={setField('title')}
                    error={Boolean(errors.title)}
                    helperText={errors.title || '一句话说清这是什么，别人才愿意点开'}
                  />
                  <TextField
                    label="Skill 名称"
                    fullWidth
                    value={form.skillName}
                    onChange={setField('skillName')}
                    helperText="可选；填写后自动并入标签首位"
                  />
                </div>

                <div className="mt-5">
                  <TextField
                    label="一句话用途 *"
                    fullWidth
                    value={form.summary}
                    onChange={setField('summary')}
                    error={Boolean(errors.summary)}
                    helperText={errors.summary || '会展示在卡片上，控制在 40 字以内效果最好'}
                  />
                </div>

                <div className="mt-5">
                  <TextField
                    select
                    label="分类 *"
                    fullWidth
                    value={form.category}
                    onChange={setField('category')}
                    helperText="选一个最贴近的分类，方便被搜到"
                  >
                    {CATEGORIES.map((c) => {
                      const Icon = CATEGORY_META[c]?.icon;
                      return (
                        <MenuItem key={c} value={c}>
                          <span className="flex items-center gap-2">
                            {Icon ? (
                              <span className="flex items-center">
                                <Icon size={16} />
                              </span>
                            ) : null}
                            {c}
                          </span>
                        </MenuItem>
                      );
                    })}
                  </TextField>
                </div>

                <div className="mt-5">
                  <TextField
                    label="正文 *"
                    fullWidth
                    multiline
                    minRows={7}
                    value={form.body}
                    onChange={setField('body')}
                    error={Boolean(errors.body)}
                    helperText={errors.body || '每行一个要点，至少 20 字，提交后自动整理成编号列表'}
                  />
                </div>
              </GlassPanel>

              {/* v2.1：媒体（可选）——图片/视频/Live 上传 */}
              <PublishMediaSection
                value={form.media}
                onChange={(items) => setForm((f) => ({ ...f, media: items }))}
                onBusyChange={setMediaBusy}
              />

              {/* 敏感词实时检测 */}
              <GlassPanel radius={24} className="p-5 sm:p-6">
                <div className="mb-3 flex items-center gap-2">
                  <span style={{ color: '#3D6E7F', display: 'flex' }}>
                    <IconShield size={18} />
                  </span>
                  <p className="ink m-0 text-sm font-semibold">敏感词自动检测（实时）</p>
                </div>

                {scanned.length > 0 ? (
                  <Alert severity="error" sx={{ borderRadius: '16px' }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>检测到 {scanned.length} 个敏感词，提交将被拦截</AlertTitle>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {scanned.map((w) => (
                        <Tag key={w} tone="danger" size="xs">
                          {w}
                        </Tag>
                      ))}
                    </div>
                    <p className="m-0 mt-2 text-[13px] leading-6">
                      请删除或改写上述表述后再提交。词库由管理员在后台维护。
                    </p>
                  </Alert>
                ) : (
                  <Alert severity="success" sx={{ borderRadius: '16px' }}>
                    当前内容未命中敏感词库（共 {state.sensitiveWords.length} 个词条）。
                  </Alert>
                )}
              </GlassPanel>

              {/* v2.6：原 Step 3 确认区合并到 Step 2 底部 —— 获取区 + 标签 + 预览 + 确认发布 */}
              {/* v2.1：获取 Skill 区（链接 + 安装包上传） */}
              <PublishAcquireSection
                link={form.link}
                file={form.file}
                publishType={form.publishType}
                onLinkChange={(e) => setForm((f) => ({ ...f, link: e.target.value }))}
                onFileChange={(file) => setForm((f) => ({ ...f, file }))}
                onBusyChange={setFileBusy}
              />

              <GlassPanel radius={28} className="p-6 sm:p-7">
                <TextField
                  label="标签"
                  fullWidth
                  value={form.tags}
                  onChange={setField('tags')}
                  helperText="用空格或逗号分隔，最多 4 个（Skill 名称已自动占首位）"
                />
              </GlassPanel>

              {/* 预览 */}
              <GlassPanel radius={28} className="p-6 sm:p-7">
                <p className="ink m-0 mb-4 text-[15px] font-bold">发布预览</p>
                <div className="rounded-m20 p-5" style={{ background: 'rgba(255,255,255,0.6)', border: '1px solid rgba(255,255,255,0.7)' }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag tone="cyan" size="xs">{form.category}</Tag>
                    <Tag tone="muted" size="xs">{publishTypeLabel(form.publishType)}</Tag>
                    <Tag tone="muted" size="xs">{publishTypeToPostType(form.publishType) === 'skill' ? '技能' : '经验'}</Tag>
                  </div>
                  <h2 className="ink mb-0 mt-3 text-lg font-bold">{form.title.trim() || '（未填写标题）'}</h2>
                  {form.skillName.trim() ? (
                    <p className="sub m-0 mt-1 text-[13px]">Skill 名称：{form.skillName.trim()}</p>
                  ) : null}
                  <p className="sub mb-0 mt-2.5 text-sm leading-6">{form.summary.trim() || '（未填写一句话用途）'}</p>
                  <ul className="sub mb-0 mt-3 space-y-1.5 pl-4 text-[15px] leading-6">
                    {form.body
                      .split('\n')
                      .map((l) => l.trim())
                      .filter(Boolean)
                      .slice(0, 6)
                      .map((point, i) => (
                        <li key={i}>{point}</li>
                      ))}
                  </ul>
                  {form.tags.trim() ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {form.tags
                        .split(/[,，\s]+/)
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .slice(0, 4)
                        .map((t) => (
                          <Tag key={t} tone="muted" size="xs">#{t}</Tag>
                        ))}
                    </div>
                  ) : null}

                  {/* v2.1：媒体 / 安装包预览 */}
                  {form.media.length ? (
                    <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {form.media.map((m) => (
                        <div key={m.url} className="relative aspect-square overflow-hidden rounded-m12" style={{ background: 'rgba(31,31,31,0.08)' }}>
                          {m.type === 'image' ? (
                            <img src={m.url} alt={m.name} className="h-full w-full object-cover" loading="lazy" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-white" style={{ background: 'rgba(31,31,31,0.35)' }}>
                              {m.type === 'live' ? 'Live' : '视频'}
                            </div>
                          )}
                          {m.type === 'live' ? (
                            <span className="absolute left-1 top-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white" style={{ background: 'rgba(214,69,65,0.92)' }}>
                              Live
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {form.file ? (
                    <p className="sub m-0 mt-3 flex items-center gap-1.5 text-[13px]">
                      安装包：{form.file.name}（{Math.round((form.file.size || 0) / 1024)} KB）
                    </p>
                  ) : null}
                </div>
              </GlassPanel>
            </>
          ) : null}

          {/* v2.6：步骤导航 ——「上一步」/「存为草稿」/「确认发布」 */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outlined"
                color="primary"
                size="large"
                onClick={goBack}
                disabled={step === 1}
                sx={{ color: '#3D6E7F' }}
              >
                上一步
              </Button>
              {step === 2 ? (
                <Button size="large" sx={{ color: '#3D6E7F' }} onClick={handleSaveDraft}>
                  存为草稿
                </Button>
              ) : null}
            </div>
            {step === 2 ? (
              <Button
                variant="contained"
                color="primary"
                size="large"
                onClick={handleSubmit}
              >
                确认发布
              </Button>
            ) : (
              <Button
                variant="contained"
                color="primary"
                size="large"
                onClick={() => {
                  setStep(2);
                }}
              >
                下一步
              </Button>
            )}
          </div>
        </div>

        {/* 右侧栏：自动记录 + 发布须知 */}
        <aside className="flex w-full shrink-0 flex-col gap-5 lg:sticky lg:top-40 lg:w-[320px]">
          <AutoRecordPanel user={identity} />
          <PublishNoticePanel />
        </aside>
      </div>
    </div>
  );
}
