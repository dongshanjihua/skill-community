import React, { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Alert from '@mui/material/Alert';
import GlassPanel from '../components/GlassPanel.jsx';
import StatusChip, { Tag } from '../components/StatusChip.jsx';
import RatingStars from '../components/RatingStars.jsx';
import EmptyState from '../components/EmptyState.jsx';
import MediaWall from '../components/detail/MediaWall.jsx';
import { SkeletonDetail } from '../components/LoadingBlock.jsx';
import {
  IconArrowLeft,
  IconBookmark,
  IconEye,
  IconStar,
  IconComment,
  IconLink,
  IconDownload,
  IconBook,
  IconFile,
} from '../components/Icons.jsx';
import { useApp } from '../state/AppContext.jsx';
import { recordView } from '../data/repository.js';
import { useSimulatedLoading } from '../hooks/useSimulatedLoading.js';
import { CATEGORY_META, CATEGORY_FALLBACK_ICON, VIEW_DEDUP_WINDOW_MS, VIEW_DEDUP_KEY_PREFIX } from '../data/constants.js';
import { formatCount, formatRating } from '../utils/format.js';
import { safeUrl } from '../utils/safeUrl.js';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../lib/useAuth.jsx';

function Stat({ icon, value, label, tone = '#3D6E7F' }) {
  return (
    <div
      className="flex flex-1 flex-col items-center gap-1 rounded-m16 px-3 py-3"
      style={{ background: 'rgba(255,255,255,0.55)', border: '1px solid rgba(255,255,255,0.6)' }}
    >
      <span className="flex items-center gap-1.5 text-base font-bold" style={{ color: tone }}>
        {icon}
        {value}
      </span>
      <span className="sub text-[12px]">{label}</span>
    </div>
  );
}

export default function DetailPage() {
  const { state, toggleFavorite, ratePost, addComment, showToast } = useApp();
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  // v2.5 REQ-V25-05：返回兜底 —— 有真实浏览器历史（idx>0）才后退，否则回首页（replace）
  const backToFeed = () => {
    if (typeof window !== 'undefined' && window.history?.state?.idx > 0) navigate(-1);
    else navigate('/', { replace: true });
  };
  const post = state.posts.find((p) => p.id === id);
  const loading = useSimulatedLoading(560, id || 'none');

  const [guideOpen, setGuideOpen] = useState(false);
  const [draftComment, setDraftComment] = useState('');
  const [draftRating, setDraftRating] = useState(0);
  const [submitting, setSubmitting] = useState(false); // v2.2：评论提交 loading

  // v2.3：打开详情页真实 +1 阅读（fire-and-forget，失败静默，不打扰浏览者）
  // v2.4：localStorage 5 分钟窗口防刷（anon 尽力而为；authenticated 服务端兜底）
  useEffect(() => {
    if (!post?.id) return;
    const key = `${VIEW_DEDUP_KEY_PREFIX}${post.id}`;
    let last = 0;
    try {
      last = Number(window.localStorage.getItem(key) || 0);
    } catch (e) {
      /* localStorage 不可用时照常计数 */
    }
    if (Date.now() - last < VIEW_DEDUP_WINDOW_MS) return; // 窗口内已计过，跳过
    recordView(post.id);
    try {
      window.localStorage.setItem(key, String(Date.now()));
    } catch (e) {
      /* 写失败不阻塞 */
    }
  }, [post?.id]);

  if (!post) {
    return (
      <GlassPanel radius={28} className="fade-up">
        <EmptyState
          icon="📄"
          title="没有选中任何内容"
          desc="请从首页或发现页点击一张卡片进入详情。"
          actionText="回到列表"
          onAction={backToFeed}
        />
      </GlassPanel>
    );
  }

  if (loading) {
    return (
      <div className="fade-up">
        <SkeletonDetail />
      </div>
    );
  }

  const meta = CATEGORY_META[post.category] || { icon: CATEGORY_FALLBACK_ICON, tone: 'cyan' };
  const CategoryIcon = meta.icon;
  const comments = state.comments[post.id] || [];
  const favorited = state.favorites.includes(post.id);
  const myRating = state.ratings[post.id] || 0;
  const unavailable = post.status === 'taken-down' || post.status === 'rejected';
  const loggedIn = state.auth.isLoggedIn;

  const copyLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(post.acquire.link);
      }
      // v2.5 REQ-V25-01：去「（演示态）」后缀
      showToast('仓库链接已复制到剪贴板', 'success');
    } catch (err) {
      showToast('复制失败，请手动选中链接文本', 'error');
    }
  };

  const downloadZip = () => {
    // v2.5 REQ-V25-01：去「（演示占位，不产生真实文件）」后缀
    showToast(`已触发下载：${post.acquire.zip}`, 'info');
  };

  const submitComment = async () => {
    const text = draftComment.trim();
    if (!text) {
      showToast('评价内容不能为空', 'error');
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    // v2.2：真库先写成功再本地同步；失败返回 false → 保留输入框内容便于重试
    const ok = await addComment(post.id, post.title, text, draftRating);
    setSubmitting(false);
    if (ok) {
      setDraftComment('');
      setDraftRating(0);
    }
  };

  return (
    <div className="fade-up flex flex-col gap-5">
      <Button
        startIcon={<IconArrowLeft size={18} />}
        onClick={backToFeed}
        sx={{ alignSelf: 'flex-start', color: '#3D6E7F' }}
      >
        返回列表
      </Button>

      <GlassPanel radius={28} className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <Tag tone="cyan">
            <span className="flex items-center gap-1">
              <CategoryIcon size={15} /> {post.category}
            </span>
          </Tag>
          <Tag tone="muted">{post.type === 'skill' ? '技能' : '经验'}</Tag>
          <StatusChip status={post.status} hot={post.hot} />
          {(post.tags || []).map((t) => (
            <Tag key={t} tone="muted" size="xs">
              #{t}
            </Tag>
          ))}
        </div>

        <h1 className="ink mb-0 mt-4 text-[22px] font-bold leading-8 sm:text-[28px] sm:leading-10">
          {post.title}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white"
            style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)' }}
          >
            {post.author.name.slice(0, 1)}
          </div>
          <div>
            <p className="ink m-0 text-sm font-semibold">{post.author.name}</p>
            <p className="sub m-0 text-xs">
              {post.author.dept} · 发布于 {post.createdAt}
            </p>
          </div>
        </div>

        {post.status === 'pending-review' ? (
          <Alert severity="warning" sx={{ mt: 3, borderRadius: '16px' }}>
            该内容正在审核中，当前仅作者本人可见，通过后才会出现在全员信息流。
          </Alert>
        ) : null}
        {post.status === 'taken-down' ? (
          <Alert severity="error" sx={{ mt: 3, borderRadius: '16px' }}>
            该内容已被管理员下架，仅在管理后台留档，不提供任何获取方式。
          </Alert>
        ) : null}
        {post.status === 'rejected' ? (
          <Alert severity="error" sx={{ mt: 3, borderRadius: '16px' }}>
            审核未通过：{post.rejectReason || '内容不符合社区规范。'}
          </Alert>
        ) : null}
        {post.status === 'removed' ? (
          <Alert severity="info" sx={{ mt: 3, borderRadius: '16px' }}>
            该内容已被作者撤回，仅在「我的发布」中留档。
          </Alert>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-3">
          <Stat icon={<IconEye size={16} />} value={formatCount(post.reads)} label="阅读" />
          <Stat icon={<IconBookmark size={16} />} value={formatCount(post.favs)} label="收藏" />
          <Stat
            icon={<IconStar size={16} filled />}
            value={`${formatRating(post.rating)}`}
            label={`${post.ratingCount} 人评分`}
            tone="#B08337"
          />
          <Stat icon={<IconComment size={16} />} value={comments.length} label="评价" />
        </div>
      </GlassPanel>

      {/* v2.1：媒体墙（图片 / 视频 / Live） */}
      {Array.isArray(post.media) && post.media.length ? (
        <GlassPanel radius={28} className="p-5 sm:p-7">
          <MediaWall media={post.media} />
        </GlassPanel>
      ) : null}

      {/* 正文 */}
      <GlassPanel radius={28} className="p-6 sm:p-8">
        <h2 className="ink m-0 text-lg font-bold">内容简介</h2>
        <p className="sub mb-0 mt-3 text-[15px] leading-7">{post.summary}</p>

        <h2 className="ink mb-0 mt-7 text-lg font-bold">核心要点</h2>
        <ul className="sub mb-0 mt-3 space-y-2.5 pl-0 text-[15px] leading-7" style={{ listStyle: 'none' }}>
          {post.points.map((point, i) => (
            <li key={i} className="flex gap-3">
              <span
                className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                style={{ background: 'rgba(122,174,192,0.24)', color: '#2F6274' }}
              >
                {i + 1}
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>

        <h2 className="ink mb-0 mt-7 text-lg font-bold">使用建议</h2>
        <p className="sub mb-0 mt-3 text-[15px] leading-7">{post.usage}</p>
      </GlassPanel>

      {/* 获取方式 */}
      <GlassPanel radius={28} className="p-6 sm:p-8">
        <h2 className="ink m-0 text-lg font-bold">获取方式</h2>
        <p className="sub m-0 mb-5 mt-2 text-sm leading-6">
          社区只做获取导航，不托管、不安装、不代为运行任何 Skill。
        </p>

        <div
          className="mb-5 flex items-center gap-2 overflow-x-auto rounded-m16 px-4 py-3 font-mono text-[13px]"
          style={{ background: 'rgba(31,31,31,0.05)', color: '#2F6274' }}
        >
          <IconLink size={16} />
          <span className="whitespace-nowrap">{post.acquire.link}</span>
        </div>

        {/* v2.1：真实文件下载卡（acquire.file） */}
        {post.acquire?.file ? (
          <div
            className="mb-5 flex flex-wrap items-center gap-3 rounded-m16 px-4 py-3"
            style={{ background: 'rgba(122,174,192,0.12)', border: '1px solid rgba(122,174,192,0.3)' }}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-m12" style={{ background: 'rgba(122,174,192,0.2)', color: '#2F6274' }}>
              <IconFile size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="ink m-0 truncate text-[14px] font-semibold">{post.acquire.file.name}</p>
              <p className="sub m-0 text-[12px]">
                {(post.acquire.file.size ? Math.round(post.acquire.file.size / 1024) : 0)} KB
                {post.acquire.file.mime ? ` · ${post.acquire.file.mime}` : ''}
              </p>
            </div>
            <Button
              variant="contained"
              color="primary"
              startIcon={<IconDownload size={18} />}
              component="a"
              href={safeUrl(post.acquire.file.url)}
              download={safeUrl(post.acquire.file.url) !== '#' ? post.acquire.file.name : undefined}
              target="_blank"
              rel="noreferrer"
              disabled={unavailable}
              onClick={(e) => {
                if (safeUrl(post.acquire.file.url) === '#') {
                  e.preventDefault();
                  showToast('无法打开不安全的下载链接', 'error');
                }
              }}
            >
              下载文件
            </Button>
          </div>
        ) : null}

        <div className="flex flex-wrap gap-3">
          <Button
            variant="contained"
            color="primary"
            startIcon={<IconLink size={18} />}
            onClick={copyLink}
            disabled={unavailable}
          >
            复制链接
          </Button>
          {!post.acquire?.file ? (
            <Button
              variant="outlined"
              color="primary"
              startIcon={<IconDownload size={18} />}
              onClick={downloadZip}
              disabled={unavailable}
            >
              下载 ZIP 占位
            </Button>
          ) : null}
          <Button
            variant="outlined"
            color="primary"
            startIcon={<IconBook size={18} />}
            onClick={() => setGuideOpen(true)}
          >
            查看导入指引
          </Button>
        </div>

        {unavailable ? (
          <p className="sub m-0 mt-3 text-xs">
            该内容已{post.status === 'taken-down' ? '下架' : '被拒绝'}，获取按钮处于禁用态。
          </p>
        ) : null}
      </GlassPanel>

      {/* 互动区 */}
      <GlassPanel radius={28} className="p-6 sm:p-8">
        <h2 className="ink m-0 text-lg font-bold">用完给个反馈</h2>
        <p className="sub m-0 mb-5 mt-2 text-sm leading-6">
          {loggedIn
            ? '收藏与评分会影响社区排序，也是作者持续分享的动力。'
            : '当前为未登录态，收藏与评分会引导你先登录公司账号。'}
        </p>

        <div className="flex flex-wrap items-center gap-4">
          <Button
            variant={favorited ? 'contained' : 'outlined'}
            color={favorited ? 'secondary' : 'primary'}
            startIcon={<IconBookmark size={18} filled={favorited} />}
            onClick={() => toggleFavorite(post.id)}
          >
            {favorited ? '已收藏' : '收藏'}
          </Button>

          <div
            className="flex items-center gap-3 rounded-full px-4 py-2"
            style={{ background: 'rgba(255,255,255,0.56)' }}
          >
            <RatingStars
              value={myRating}
              onChange={(v) => ratePost(post.id, v)}
              showText
              disabled={!loggedIn}
            />
          </div>
        </div>
      </GlassPanel>

      {/* 评论区 */}
      <GlassPanel radius={28} className="p-6 sm:p-8">
        <h2 className="ink m-0 text-lg font-bold">评价（{comments.length}）</h2>

        <div className="mt-5">
          <TextField
            fullWidth
            multiline
            minRows={3}
            placeholder={loggedIn ? '说说这个内容帮你解决了什么问题…' : '登录后可以发表评价'}
            value={draftComment}
            onChange={(e) => setDraftComment(e.target.value)}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="sub text-sm">附带评分</span>
              <RatingStars value={draftRating} onChange={setDraftRating} size={18} disabled={!loggedIn} />
            </div>
            <Button variant="contained" color="primary" onClick={submitComment} disabled={submitting}>
              {submitting ? '发布中…' : '发布评价'}
            </Button>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {comments.length === 0 ? (
            <EmptyState
              compact
              icon="💬"
              title="还没有人评价"
              desc="成为第一个反馈的人，让后面的人少走弯路。"
            />
          ) : (
            comments.map((c) => (
              <div
                key={c.id}
                className="rounded-m20 p-4"
                style={{
                  background: c.mine ? 'rgba(122,174,192,0.16)' : 'rgba(255,255,255,0.55)',
                  border: '1px solid rgba(255,255,255,0.6)',
                }}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white"
                    style={{ background: 'linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)' }}
                  >
                    {c.author.name.slice(0, 1)}
                  </div>
                  <span className="ink text-[13px] font-semibold">{c.author.name}</span>
                  <span className="sub text-[12px]">{c.author.dept}</span>
                  {c.mine ? (
                    <Tag tone="cyan" size="xs">
                      我的评价
                    </Tag>
                  ) : null}
                  {c.rating ? (
                    <span className="flex items-center gap-1 text-[12px]" style={{ color: '#B08337' }}>
                      <IconStar size={13} filled /> {c.rating}
                    </span>
                  ) : null}
                  <span className="sub ml-auto text-[12px]">{c.at}</span>
                </div>
                <p className="ink mb-0 mt-2.5 text-sm leading-6">{c.content}</p>
              </div>
            ))
          )}
        </div>
      </GlassPanel>

      {/* 导入指引弹窗 */}
      <Dialog open={guideOpen} onClose={() => setGuideOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>导入指引</DialogTitle>
        <DialogContent>
          <p className="sub m-0 mb-4 text-sm leading-6">
            以下步骤为示例文案。真实环境的依赖安装与运行方式，请以内网仓库 README 为准。
          </p>
          <ol className="ink m-0 space-y-3 pl-5 text-sm leading-6">
            {post.acquire.guide.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ol>
          <Alert severity="info" sx={{ mt: 3, borderRadius: '16px' }}>
            社区不代为安装与运行，请在自己的环境中评估后使用。
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setGuideOpen(false)}>知道了</Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
