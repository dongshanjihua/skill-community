import React, { useMemo } from 'react';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import IconButton from '@mui/material/IconButton';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import GlassPanel from '../components/GlassPanel.jsx';
import PostCard from '../components/PostCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { SkeletonCardGrid } from '../components/LoadingBlock.jsx';
import { IconSearch, IconClose, IconFilter } from '../components/Icons.jsx';
import { useApp } from '../state/AppContext.jsx';
import { selectDiscoverResults } from '../state/selectors.js';
import { useSimulatedLoading } from '../hooks/useSimulatedLoading.js';
import { CATEGORIES, CATEGORY_META } from '../data/constants.js';
import { useNavigate } from 'react-router-dom';

const SORTS = [
  { value: 'hot', label: '热门' },
  { value: 'new', label: '最新' },
  { value: 'rating', label: '评分' },
];

export default function DiscoverPage() {
  const { state, dispatch } = useApp();
  const navigate = useNavigate();
  const openPost = (postId) => navigate(`/post/${postId}`);
  const { keyword, category, sort } = state.search;
  const loading = useSimulatedLoading(520, `discover-${category}`);

  const results = useMemo(() => selectDiscoverResults(state), [state, keyword, category, sort]);

  const setSearch = (patch) => dispatch({ type: 'SET_SEARCH', patch });
  const commentCount = (id) => (state.comments[id] || []).length;

  return (
    <div className="fade-up flex flex-col gap-6">
      <GlassPanel radius={28} className="p-5 sm:p-6">
        <h1 className="ink m-0 text-xl font-bold sm:text-2xl">发现 · 找到能直接用的东西</h1>
        <p className="sub m-0 mb-5 mt-2 text-sm leading-6">
          支持标题、摘要、标签、作者、部门全字段实时匹配，输入即筛。
        </p>

        <TextField
          fullWidth
          size="medium"
          placeholder="按分类/关键词搜索与筛选，快速找到想要的"
          value={keyword}
          onChange={(e) => setSearch({ keyword: e.target.value })}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <span style={{ color: '#3D6E7F', display: 'flex' }}>
                  <IconSearch size={20} />
                </span>
              </InputAdornment>
            ),
            endAdornment: keyword ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={() => setSearch({ keyword: '' })} sx={{ color: '#3D6E7F' }}>
                  <IconClose size={18} />
                </IconButton>
              </InputAdornment>
            ) : null,
          }}
        />

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="sub mr-1 flex items-center gap-1.5 text-xs font-semibold">
            <IconFilter size={15} /> 分类
          </span>
          {['全部', ...CATEGORIES].map((c) => {
            const active = category === c;
            const meta = CATEGORY_META[c];
            const CategoryIcon = meta ? meta.icon : null;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setSearch({ category: c })}
                className="cursor-pointer rounded-full border-0 px-3.5 py-1.5 text-[13px] transition-all"
                style={{
                  background: active ? 'rgba(122,174,192,0.26)' : 'rgba(255,255,255,0.56)',
                  color: active ? '#2F6274' : '#3D6E7F',
                  fontWeight: active ? 700 : 500,
                  boxShadow: active
                    ? 'inset 0 0 0 1px rgba(122,174,192,0.55)'
                    : 'inset 0 0 0 1px rgba(255,255,255,0.6)',
                }}
              >
                {CategoryIcon ? (
                  <span className="mr-1.5 inline-flex translate-y-[-1px] items-center">
                    <CategoryIcon size={15} />
                  </span>
                ) : null}
                {c}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <ToggleButtonGroup
            exclusive
            size="small"
            value={sort}
            onChange={(_, v) => v && setSearch({ sort: v })}
            sx={{
              background: 'rgba(255,255,255,0.56)',
              borderRadius: '999px',
              padding: '3px',
              '& .MuiToggleButton-root': {
                border: 0,
                borderRadius: '999px !important',
                px: 2.2,
                color: '#3D6E7F',
                fontSize: 13,
              },
              '& .Mui-selected': {
                background: 'rgba(122,174,192,0.28) !important',
                color: '#2F6274 !important',
                fontWeight: 700,
              },
            }}
          >
            {SORTS.map((s) => (
              <ToggleButton key={s.value} value={s.value}>
                {s.label}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>

          <span className="sub text-sm">
            共 <strong className="ink">{results.length}</strong> 条结果
            {keyword ? ` · 关键词「${keyword}」` : ''}
          </span>
        </div>
      </GlassPanel>

      {loading ? (
        <SkeletonCardGrid count={6} />
      ) : results.length === 0 ? (
        <GlassPanel radius={28}>
          <EmptyState
            icon="🔍"
            title="没有找到匹配的内容"
            desc={
              keyword
                ? `换个关键词试试，或者把「${keyword}」发布成一条新内容，让下一个搜的人能找到。`
                : '当前筛选条件下没有内容，试试切换分类。'
            }
            actionText="清空筛选条件"
            onAction={() => setSearch({ keyword: '', category: '全部' })}
          />
        </GlassPanel>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              onOpen={openPost}
              commentCount={commentCount(p.id)}
              favorited={state.favorites.includes(p.id)}
              ownerNote={p.status === 'pending-review' ? '审核中 · 当前仅你本人可见' : ''}
            />
          ))}
        </div>
      )}
    </div>
  );
}
