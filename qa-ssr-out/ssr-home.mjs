// qa-ssr-entry.jsx
import React24 from "react";
import { renderToString } from "react-dom/server";
import { ThemeProvider, StyledEngineProvider } from "@mui/material/styles";

// src/App.jsx
import React23 from "react";

// src/state/AppContext.jsx
import React, { createContext, useContext, useMemo, useReducer, useCallback } from "react";

// src/data/mockData.js
var CURRENT_USER = {
  id: "u-zhangsan",
  name: "\u5F20\u4E09",
  dept: "\u79D1\u6280\u90E8",
  title: "\u9AD8\u7EA7\u5DE5\u7A0B\u5E08",
  joinedAt: "2023-04-08"
};
var CATEGORIES = [
  "\u6548\u7387\u5DE5\u5177",
  "\u6570\u636E\u5206\u6790",
  "\u81EA\u52A8\u5316\u811A\u672C",
  "\u8BBE\u8BA1\u7D20\u6750",
  "\u6587\u6863\u6A21\u677F",
  "\u5B89\u5168\u5408\u89C4",
  "AI \u63D0\u6548",
  "\u65B0\u4EBA\u6307\u5357"
];
var CATEGORY_META = {
  \u6548\u7387\u5DE5\u5177: { icon: "\u26A1", tone: "cyan" },
  \u6570\u636E\u5206\u6790: { icon: "\u{1F4CA}", tone: "cyan" },
  \u81EA\u52A8\u5316\u811A\u672C: { icon: "\u{1F916}", tone: "gold" },
  \u8BBE\u8BA1\u7D20\u6750: { icon: "\u{1F3A8}", tone: "gold" },
  \u6587\u6863\u6A21\u677F: { icon: "\u{1F4C4}", tone: "cyan" },
  \u5B89\u5168\u5408\u89C4: { icon: "\u{1F6E1}\uFE0F", tone: "gold" },
  "AI \u63D0\u6548": { icon: "\u2728", tone: "cyan" },
  \u65B0\u4EBA\u6307\u5357: { icon: "\u{1F331}", tone: "gold" }
};
var SENSITIVE_WORDS = [
  "\u5185\u90E8\u673A\u5BC6",
  "\u7EDD\u5BC6",
  "\u5BA2\u6237\u8EAB\u4EFD\u8BC1",
  "\u5916\u6CC4",
  "\u7834\u89E3",
  "\u79C1\u81EA\u552E\u5356",
  "\u7ED5\u8FC7\u5BA1\u6279"
];
var STATUS_META = {
  normal: { label: "\u6B63\u5E38", tone: "cyan", desc: "\u5DF2\u901A\u8FC7\u5BA1\u6838\uFF0C\u5168\u5458\u53EF\u89C1" },
  "pending-review": { label: "\u5F85\u5BA1\u6838", tone: "warning", desc: "\u5DF2\u63D0\u4EA4\uFF0C\u7B49\u5F85\u7BA1\u7406\u5458\u5904\u7406" },
  rejected: { label: "\u5DF2\u62D2\u7EDD", tone: "danger", desc: "\u5BA1\u6838\u672A\u901A\u8FC7\uFF0C\u4F5C\u8005\u53EF\u4FEE\u6539\u540E\u91CD\u63D0" },
  removed: { label: "\u5DF2\u64A4\u56DE", tone: "muted", desc: "\u4F5C\u8005\u4E3B\u52A8\u64A4\u56DE\uFF0C\u524D\u53F0\u4E0D\u53EF\u89C1" },
  "taken-down": { label: "\u5DF2\u4E0B\u67B6", tone: "danger", desc: "\u7BA1\u7406\u5458\u4E0B\u67B6\uFF0C\u524D\u53F0\u4E0D\u53EF\u89C1" }
};
var A = {
  zhangsan: { name: "\u5F20\u4E09", dept: "\u79D1\u6280\u90E8" },
  lisi: { name: "\u674E\u56DB", dept: "\u98CE\u63A7\u90E8" },
  wangwu: { name: "\u738B\u4E94", dept: "HR" },
  zhaoliu: { name: "\u8D75\u516D", dept: "\u5B9E\u4E60\u751F" },
  qianqi: { name: "\u94B1\u4E03", dept: "\u6570\u636E\u7EC4" },
  sunba: { name: "\u5B59\u516B", dept: "\u8FD0\u8425\u90E8" },
  zhoujiu: { name: "\u5468\u4E5D", dept: "\u8D22\u52A1\u90E8" },
  wushi: { name: "\u5434\u5341", dept: "\u6CD5\u52A1\u90E8" },
  zhengshiyi: { name: "\u90D1\u5341\u4E00", dept: "\u8BBE\u8BA1\u4E2D\u5FC3" },
  fengshier: { name: "\u51AF\u5341\u4E8C", dept: "\u5BA2\u670D\u4E2D\u5FC3" }
};
var acquire = (slug, zip, guide) => ({
  link: `https://gitlab.internal.demo/skill-hub/${slug}`,
  zip: `${zip}.zip`,
  guide
});
var COMMON_GUIDE = [
  "\u70B9\u51FB\u300C\u590D\u5236\u94FE\u63A5\u300D\uFF0C\u5728\u5185\u7F51 GitLab \u6253\u5F00\u5BF9\u5E94\u4ED3\u5E93\u3002",
  "\u6309 README \u4E2D\u7684\u4F9D\u8D56\u6E05\u5355\u51C6\u5907\u8FD0\u884C\u73AF\u5883\uFF08\u793E\u533A\u4E0D\u4EE3\u4E3A\u5B89\u88C5\uFF09\u3002",
  "\u628A\u811A\u672C / \u6A21\u677F\u653E\u5230\u81EA\u5DF1\u7684\u5DE5\u4F5C\u76EE\u5F55\uFF0C\u6309\u6CE8\u91CA\u4FEE\u6539\u914D\u7F6E\u9879\u3002",
  "\u9996\u6B21\u4F7F\u7528\u5EFA\u8BAE\u5148\u7528\u6D4B\u8BD5\u6570\u636E\u8DD1\u4E00\u904D\uFF0C\u786E\u8BA4\u8F93\u51FA\u7B26\u5408\u9884\u671F\u3002"
];
var DOC_GUIDE = [
  "\u70B9\u51FB\u300C\u4E0B\u8F7D ZIP \u5360\u4F4D\u300D\u83B7\u53D6\u6A21\u677F\u538B\u7F29\u5305\uFF08\u6F14\u793A\u6001\u4E0D\u4EA7\u751F\u771F\u5B9E\u6587\u4EF6\uFF09\u3002",
  "\u89E3\u538B\u540E\u7528 Office / WPS \u6253\u5F00\uFF0C\u5148\u901A\u8BFB\u4E00\u904D\u5B57\u6BB5\u8BF4\u660E\u3002",
  "\u6309\u81EA\u5DF1\u56E2\u961F\u60C5\u51B5\u5220\u6539\u7AE0\u8282\uFF0C\u4FDD\u7559\u5FC5\u586B\u9879\u3002",
  "\u5B9A\u7A3F\u540E\u8D70\u672C\u90E8\u95E8\u65E2\u6709\u7684\u8BC4\u5BA1\u6D41\u7A0B\u3002"
];
var POSTS = [
  {
    id: "p01",
    type: "skill",
    title: "\u4E00\u952E\u6279\u91CF\u91CD\u547D\u540D\u6587\u4EF6\u7684 Python \u811A\u672C",
    category: "\u81EA\u52A8\u5316\u811A\u672C",
    author: A.zhangsan,
    summary: "\u6309\u65E5\u671F\u3001\u5E8F\u53F7\u3001\u5173\u952E\u5B57\u89C4\u5219\u6279\u91CF\u91CD\u547D\u540D\uFF0C\u652F\u6301\u9884\u89C8\u4E0E\u56DE\u6EDA\uFF0C\u5904\u7406\u4E0A\u5343\u4E2A\u6587\u4EF6\u53EA\u8981\u51E0\u79D2\u3002",
    points: [
      "\u652F\u6301\u300C\u524D\u7F00 + \u65E5\u671F + \u9012\u589E\u5E8F\u53F7\u300D\u4E09\u6BB5\u5F0F\u547D\u540D\u89C4\u5219\uFF0C\u89C4\u5219\u5199\u5728 config.yaml \u91CC",
      "\u6267\u884C\u524D\u5148\u751F\u6210\u6539\u540D\u9884\u89C8\u8868\uFF0C\u786E\u8BA4\u65E0\u8BEF\u518D\u843D\u76D8\uFF0C\u907F\u514D\u8BEF\u64CD\u4F5C",
      "\u81EA\u52A8\u8BB0\u5F55 rename-log.json\uFF0C\u53EF\u4E00\u952E\u56DE\u6EDA\u5230\u6539\u540D\u524D\u7684\u72B6\u6001",
      "\u7EAF\u672C\u5730\u8FD0\u884C\uFF0C\u4E0D\u4E0A\u4F20\u4EFB\u4F55\u6587\u4EF6"
    ],
    usage: "\u9002\u5408\u8FD0\u8425\u3001\u8BBE\u8BA1\u3001\u6D4B\u8BD5\u540C\u5B66\u6574\u7406\u4EA4\u4ED8\u7269\u76EE\u5F55\u3002\u5EFA\u8BAE\u5148\u5728\u526F\u672C\u76EE\u5F55\u8BD5\u8DD1\u3002",
    tags: ["Python", "\u6279\u91CF\u5904\u7406", "\u6587\u4EF6\u6574\u7406"],
    reads: 3820,
    favs: 412,
    rating: 4.8,
    ratingCount: 126,
    status: "normal",
    hot: true,
    createdAt: "2026-05-12",
    reviewResult: "approved",
    acquire: acquire("batch-rename", "batch-rename-v2.3", COMMON_GUIDE)
  },
  {
    id: "p02",
    type: "skill",
    title: "Excel \u900F\u89C6\u8868\u5341\u5206\u949F\u5165\u95E8\uFF08\u9644\u53EF\u590D\u7528\u6A21\u677F\uFF09",
    category: "\u6570\u636E\u5206\u6790",
    author: A.qianqi,
    summary: "\u4ECE\u96F6\u8BB2\u900F\u89C6\u8868\u7684\u56DB\u4E2A\u533A\u57DF\uFF0C\u914D\u4E09\u5F20\u771F\u5B9E\u4E1A\u52A1\u6837\u8868\uFF0C\u770B\u5B8C\u5C31\u80FD\u81EA\u5DF1\u62C9\u51FA\u6708\u5EA6\u7ECF\u8425\u770B\u677F\u3002",
    points: [
      "\u7528\u300C\u8BA2\u5355\u6D41\u6C34\u8868\u300D\u8BB2\u6E05\u884C / \u5217 / \u503C / \u7B5B\u9009\u56DB\u4E2A\u533A\u57DF\u7684\u5173\u7CFB",
      "\u7ED9\u51FA\u4E09\u4E2A\u9AD8\u9891\u573A\u666F\u6A21\u677F\uFF1A\u6708\u5EA6\u8D8B\u52BF\u3001\u90E8\u95E8\u5BF9\u6BD4\u3001\u5F02\u5E38\u660E\u7EC6\u4E0B\u94BB",
      "\u9644\u5E26 10 \u4E2A\u5E38\u89C1\u8E29\u5751\u70B9\uFF0C\u6BD4\u5982\u65E5\u671F\u5206\u7EC4\u5931\u6548\u3001\u6570\u503C\u88AB\u8BC6\u522B\u6210\u6587\u672C",
      "\u6A21\u677F\u5DF2\u505A\u597D\u5207\u7247\u5668\u8054\u52A8\uFF0C\u66FF\u6362\u6570\u636E\u6E90\u5373\u53EF\u7528"
    ],
    usage: "\u65B0\u540C\u5B66\u5EFA\u8BAE\u6309\u987A\u5E8F\u505A\u5B8C\u4E09\u4E2A\u7EC3\u4E60\uFF1B\u8001\u540C\u5B66\u53EF\u76F4\u63A5\u53D6\u6A21\u677F\u3002",
    tags: ["Excel", "\u900F\u89C6\u8868", "\u770B\u677F"],
    reads: 5210,
    favs: 688,
    rating: 4.9,
    ratingCount: 204,
    status: "normal",
    hot: true,
    createdAt: "2026-05-20",
    reviewResult: "approved",
    acquire: acquire("excel-pivot-starter", "excel-pivot-templates", DOC_GUIDE)
  },
  {
    id: "p03",
    type: "skill",
    title: "\u5468\u62A5\u81EA\u52A8\u6C47\u603B\u52A9\u624B\uFF08\u591A\u534F\u4F5C\u5E73\u53F0\u901A\u7528\uFF09",
    category: "\u6548\u7387\u5DE5\u5177",
    author: A.sunba,
    summary: "\u628A\u6563\u843D\u5728\u7FA4\u91CC\u7684\u65E5\u62A5\u6309\u4EBA\u805A\u5408\u6210\u5468\u62A5\u521D\u7A3F\uFF0C\u7701\u6389\u6BCF\u5468\u4E94\u4E24\u5C0F\u65F6\u7684\u590D\u5236\u7C98\u8D34\u3002",
    points: [
      "\u8BFB\u53D6\u672C\u5730\u5BFC\u51FA\u7684\u804A\u5929\u8BB0\u5F55 / \u8868\u683C\uFF0C\u6309\u300C\u4EBA + \u65E5\u671F\u300D\u805A\u5408",
      "\u81EA\u52A8\u8BC6\u522B\u300C\u4ECA\u65E5\u5B8C\u6210 / \u660E\u65E5\u8BA1\u5212 / \u98CE\u9669\u300D\u4E09\u6BB5\u7ED3\u6784",
      "\u8F93\u51FA Markdown \u4E0E Word \u4E24\u79CD\u683C\u5F0F\uFF0C\u76F4\u63A5\u8D34\u8FDB\u5468\u62A5",
      "\u652F\u6301\u81EA\u5B9A\u4E49\u5173\u952E\u8BCD\uFF0C\u628A\u65E0\u5173\u95F2\u804A\u8FC7\u6EE4\u6389"
    ],
    usage: "\u9700\u8981\u81EA\u5DF1\u5148\u4ECE\u534F\u4F5C\u5E73\u53F0\u5BFC\u51FA\u8BB0\u5F55\u6587\u4EF6\uFF0C\u5DE5\u5177\u4E0D\u63A5\u7BA1\u4EFB\u4F55\u8D26\u53F7\u3002",
    tags: ["\u5468\u62A5", "\u6587\u672C\u805A\u5408", "\u6548\u7387"],
    reads: 4460,
    favs: 553,
    rating: 4.6,
    ratingCount: 158,
    status: "normal",
    hot: true,
    createdAt: "2026-05-28",
    reviewResult: "approved",
    acquire: acquire("weekly-report-helper", "weekly-report-helper", COMMON_GUIDE)
  },
  {
    id: "p04",
    type: "skill",
    title: "Prompt \u6A21\u677F\u5E93\uFF1A\u5199\u5468\u62A5\u3001\u5199\u65B9\u6848\u3001\u5199\u590D\u76D8",
    category: "AI \u63D0\u6548",
    author: A.zhangsan,
    summary: "\u6C89\u6DC0\u4E86 38 \u6761\u7ECF\u8FC7\u5B9E\u6218\u6253\u78E8\u7684\u63D0\u793A\u8BCD\u6A21\u677F\uFF0C\u6BCF\u6761\u90FD\u6807\u4E86\u9002\u7528\u573A\u666F\u548C\u5931\u8D25\u6848\u4F8B\u3002",
    points: [
      "\u6309\u300C\u89D2\u8272 + \u4EFB\u52A1 + \u7EA6\u675F + \u8F93\u51FA\u683C\u5F0F\u300D\u56DB\u6BB5\u5F0F\u7EDF\u4E00\u7ED3\u6784",
      "\u6BCF\u6761\u6A21\u677F\u9644\u4E00\u4E2A\u6B63\u4F8B\u3001\u4E00\u4E2A\u53CD\u4F8B\uFF0C\u8BF4\u660E\u4E3A\u4EC0\u4E48\u4F1A\u8DD1\u504F",
      "\u8986\u76D6\u5468\u62A5\u3001\u65B9\u6848\u3001\u590D\u76D8\u3001\u4F1A\u8BAE\u7EAA\u8981\u3001\u9700\u6C42\u6F84\u6E05\u4E94\u7C7B\u9AD8\u9891\u573A\u666F",
      "\u63D0\u4F9B\u300C\u6E10\u8FDB\u8FFD\u95EE\u300D\u8BDD\u672F\uFF0C\u7528\u4E8E\u628A\u6A21\u7CCA\u9700\u6C42\u804A\u6E05\u695A"
    ],
    usage: "\u76F4\u63A5\u590D\u5236\u6A21\u677F\u66FF\u6362\u82B1\u62EC\u53F7\u5185\u5BB9\u5373\u53EF\u3002\u6D89\u53CA\u4E1A\u52A1\u6570\u636E\u65F6\u8BF7\u5148\u8131\u654F\u3002",
    tags: ["Prompt", "\u6A21\u677F", "\u5199\u4F5C"],
    reads: 6890,
    favs: 902,
    rating: 4.7,
    ratingCount: 271,
    status: "normal",
    hot: true,
    createdAt: "2026-06-02",
    reviewResult: "approved",
    acquire: acquire("prompt-library", "prompt-library-v4", DOC_GUIDE)
  },
  {
    id: "p05",
    type: "experience",
    title: "\u65B0\u4EBA\u5165\u804C\u7B2C\u4E00\u5468\u8BE5\u505A\u7684 12 \u4EF6\u4E8B",
    category: "\u65B0\u4EBA\u6307\u5357",
    author: A.wangwu,
    summary: "HR \u89C6\u89D2\u6574\u7406\u7684\u5165\u804C\u6E05\u5355\uFF0C\u4ECE\u5DE5\u4F4D\u3001\u6743\u9650\u5230\u7B2C\u4E00\u6B21\u4E00\u5BF9\u4E00\u6C9F\u901A\uFF0C\u6309\u5929\u6392\u597D\u4E86\u3002",
    points: [
      "Day1\uFF1A\u8BBE\u5907\u9886\u53D6\u3001\u8D26\u53F7\u5F00\u901A\u3001\u529E\u516C\u7CFB\u7EDF\u5DE1\u793C",
      "Day2-3\uFF1A\u8BFB\u90E8\u95E8 Wiki\uFF0C\u753B\u51FA\u81EA\u5DF1\u6240\u5728\u4E1A\u52A1\u7684\u4E0A\u4E0B\u6E38\u5173\u7CFB\u56FE",
      "Day4\uFF1A\u7EA6\u76F4\u5C5E\u4E3B\u7BA1\u505A\u7B2C\u4E00\u6B21\u4E00\u5BF9\u4E00\uFF0C\u660E\u786E 30/60/90 \u5929\u76EE\u6807",
      "Day5\uFF1A\u7ED9\u81EA\u5DF1\u5199\u4E00\u4EFD\u300C\u6211\u662F\u8C01 + \u6211\u80FD\u5E2E\u4EC0\u4E48\u300D\u7684\u81EA\u6211\u4ECB\u7ECD\u5E76\u53D1\u5230\u7EC4\u5185"
    ],
    usage: "\u5EFA\u8BAE\u6253\u5370\u51FA\u6765\u8D34\u5728\u5DE5\u4F4D\uFF0C\u6BCF\u5B8C\u6210\u4E00\u9879\u6253\u4E2A\u52FE\u3002",
    tags: ["\u5165\u804C", "\u6E05\u5355", "\u65B0\u4EBA"],
    reads: 3120,
    favs: 401,
    rating: 4.5,
    ratingCount: 98,
    status: "normal",
    hot: false,
    createdAt: "2026-04-18",
    reviewResult: "approved",
    acquire: acquire("onboarding-checklist", "onboarding-week1", DOC_GUIDE)
  },
  {
    id: "p06",
    type: "skill",
    title: "\u5185\u90E8\u8BBE\u8BA1\u89C4\u8303\u7EC4\u4EF6\u5305\uFF08\u542B\u6E90\u6587\u4EF6\uFF09",
    category: "\u8BBE\u8BA1\u7D20\u6750",
    author: A.zhengshiyi,
    summary: "\u7EDF\u4E00\u7684\u6309\u94AE\u3001\u8868\u5355\u3001\u5361\u7247\u3001\u56FE\u8868\u6837\u5F0F\uFF0C\u8986\u76D6\u4EAE\u6697\u4E24\u5957\u4E3B\u9898\uFF0C\u6807\u6CE8\u4E86\u95F4\u8DDD\u4E0E\u5706\u89D2\u89C4\u5219\u3002",
    points: [
      "\u57FA\u7840\u7EC4\u4EF6 64 \u4E2A\uFF0C\u5168\u90E8\u505A\u4E86\u53D8\u4F53\u4E0E\u81EA\u52A8\u5E03\u5C40",
      "\u8272\u677F\u4E0E\u5B57\u9636\u5DF2\u505A\u6210\u6837\u5F0F\u53D8\u91CF\uFF0C\u6539\u4E00\u5904\u5168\u5C40\u751F\u6548",
      "\u9644\u300C\u4EC0\u4E48\u65F6\u5019\u7528\u54EA\u4E2A\u7EC4\u4EF6\u300D\u7684\u51B3\u7B56\u6811\uFF0C\u51CF\u5C11\u6765\u56DE\u6C9F\u901A",
      "\u542B\u79FB\u52A8\u7AEF\u4E0E\u684C\u9762\u7AEF\u4E24\u5957\u6805\u683C"
    ],
    usage: "\u8BBE\u8BA1\u540C\u5B66\u76F4\u63A5\u5F15\u7528\u7EC4\u4EF6\u5E93\uFF1B\u7814\u53D1\u540C\u5B66\u53EF\u5BF9\u7167\u6807\u6CE8\u8FD8\u539F\u3002",
    tags: ["\u8BBE\u8BA1\u7CFB\u7EDF", "\u7EC4\u4EF6\u5E93", "\u89C4\u8303"],
    reads: 2740,
    favs: 356,
    rating: 4.6,
    ratingCount: 87,
    status: "normal",
    hot: false,
    createdAt: "2026-04-25",
    acquire: acquire("design-system-kit", "design-system-kit", DOC_GUIDE)
  },
  {
    id: "p07",
    type: "skill",
    title: "\u5408\u540C\u8BC4\u5BA1\u8981\u70B9\u6E05\u5355 v3",
    category: "\u5B89\u5168\u5408\u89C4",
    author: A.wushi,
    summary: "\u6CD5\u52A1\u6574\u7406\u7684 47 \u6761\u8BC4\u5BA1\u8981\u70B9\uFF0C\u6309\u5408\u540C\u7C7B\u578B\u5206\u7EC4\uFF0C\u6807\u6CE8\u4E86\u300C\u5FC5\u987B\u6539\u300D\u4E0E\u300C\u53EF\u534F\u5546\u300D\u3002",
    points: [
      "\u6309\u91C7\u8D2D\u3001\u670D\u52A1\u3001\u5408\u4F5C\u3001\u4FDD\u5BC6\u56DB\u7C7B\u5408\u540C\u5206\u522B\u5217\u8981\u70B9",
      "\u6BCF\u6761\u6807\u6CE8\u98CE\u9669\u7B49\u7EA7\uFF0C\u7EA2\u8272\u9879\u672A\u5904\u7406\u4E0D\u5EFA\u8BAE\u7B7E\u7F72",
      "\u9644\u5E38\u89C1\u5BF9\u65B9\u8BDD\u672F\u4E0E\u5E94\u5BF9\u5EFA\u8BAE",
      "\u7ED3\u5C3E\u6709\u4E00\u9875\u901F\u67E5\u8868\uFF0C\u8BC4\u5BA1\u4F1A\u4E0A\u53EF\u76F4\u63A5\u5BF9\u7167"
    ],
    usage: "\u4E1A\u52A1\u540C\u5B66\u5148\u81EA\u67E5\u4E00\u904D\u518D\u63D0\u6CD5\u52A1\uFF0C\u80FD\u663E\u8457\u7F29\u77ED\u8BC4\u5BA1\u5468\u671F\u3002",
    tags: ["\u5408\u540C", "\u6CD5\u52A1", "\u98CE\u9669"],
    reads: 1980,
    favs: 244,
    rating: 4.4,
    ratingCount: 63,
    status: "normal",
    hot: false,
    createdAt: "2026-04-30",
    reviewResult: "approved",
    acquire: acquire("contract-review-checklist", "contract-review-v3", DOC_GUIDE)
  },
  {
    id: "p08",
    type: "skill",
    title: "\u9879\u76EE\u7ACB\u9879\u6587\u6863\u6A21\u677F\uFF08\u542B\u8BC4\u5BA1 checklist\uFF09",
    category: "\u6587\u6863\u6A21\u677F",
    author: A.sunba,
    summary: "\u4E00\u4EFD\u80FD\u8FC7\u8BC4\u5BA1\u7684\u7ACB\u9879\u6587\u6863\u957F\u4EC0\u4E48\u6837\uFF0C\u6A21\u677F\u91CC\u6BCF\u4E2A\u7AE0\u8282\u90FD\u5199\u4E86\u586B\u5199\u63D0\u793A\u3002",
    points: [
      "\u80CC\u666F / \u76EE\u6807 / \u65B9\u6848 / \u8D44\u6E90 / \u91CC\u7A0B\u7891 / \u98CE\u9669 \u516D\u6BB5\u5F0F\u7ED3\u6784",
      "\u76EE\u6807\u7AE0\u8282\u5F3A\u5236\u8981\u6C42\u5199\u53EF\u5EA6\u91CF\u6307\u6807\uFF0C\u675C\u7EDD\u300C\u63D0\u5347\u4F53\u9A8C\u300D\u8FD9\u7C7B\u7A7A\u8BDD",
      "\u9644\u8BC4\u5BA1 checklist\uFF0C\u81EA\u67E5\u901A\u8FC7\u7387\u80FD\u63D0\u9AD8\u4E0D\u5C11",
      "\u5E26\u4E00\u4E2A\u771F\u5B9E\u8131\u654F\u6837\u4F8B\u4F9B\u53C2\u8003"
    ],
    usage: "\u5EFA\u8BAE\u5728\u5199\u4E4B\u524D\u5148\u8DDF\u4E3B\u7BA1\u5BF9\u9F50\u76EE\u6807\uFF0C\u518D\u52A8\u7B14\u586B\u6A21\u677F\u3002",
    tags: ["\u7ACB\u9879", "\u6A21\u677F", "\u8BC4\u5BA1"],
    reads: 2330,
    favs: 289,
    rating: 4.3,
    ratingCount: 71,
    status: "normal",
    hot: false,
    createdAt: "2026-05-06",
    acquire: acquire("project-charter-template", "project-charter", DOC_GUIDE)
  },
  {
    id: "p09",
    type: "experience",
    title: "SQL \u6162\u67E5\u8BE2\u6392\u67E5\u624B\u518C",
    category: "\u6570\u636E\u5206\u6790",
    author: A.qianqi,
    summary: "\u4ECE\u6267\u884C\u8BA1\u5212\u770B\u8D77\uFF0C\u4E00\u6B65\u6B65\u5B9A\u4F4D\u6162\u5728\u54EA\uFF1B\u9644 8 \u4E2A\u771F\u5B9E\u6848\u4F8B\u7684\u524D\u540E\u5BF9\u6BD4\u3002",
    points: [
      "\u5148\u770B\u6267\u884C\u8BA1\u5212\u518D\u6539 SQL\uFF0C\u522B\u4E0A\u6765\u5C31\u52A0\u7D22\u5F15",
      "\u5E38\u89C1\u4E94\u79CD\u6162\u56E0\uFF1A\u5168\u8868\u626B\u63CF\u3001\u7D22\u5F15\u5931\u6548\u3001\u9690\u5F0F\u8F6C\u6362\u3001\u5927\u91CF\u56DE\u8868\u3001\u4E34\u65F6\u8868\u843D\u76D8",
      "\u6BCF\u4E2A\u6848\u4F8B\u7ED9\u51FA\u300C\u6539\u524D SQL / \u6539\u540E SQL / \u8017\u65F6\u5BF9\u6BD4\u300D",
      "\u7ED3\u5C3E\u9644\u4E00\u5F20\u6392\u67E5\u6D41\u7A0B\u56FE"
    ],
    usage: "\u751F\u4EA7\u5E93\u67E5\u8BE2\u8BF7\u8D70\u53EA\u8BFB\u8D26\u53F7\uFF0C\u907F\u514D\u5F71\u54CD\u7EBF\u4E0A\u3002",
    tags: ["SQL", "\u6027\u80FD", "\u6392\u67E5"],
    reads: 3560,
    favs: 471,
    rating: 4.7,
    ratingCount: 142,
    status: "normal",
    hot: false,
    createdAt: "2026-05-09",
    reviewResult: "approved",
    acquire: acquire("sql-slow-query-guide", "sql-slow-query", COMMON_GUIDE)
  },
  {
    id: "p10",
    type: "experience",
    title: "\u7528 AI \u505A\u4F1A\u8BAE\u7EAA\u8981\u7684\u5B8C\u6574\u6D41\u7A0B",
    category: "AI \u63D0\u6548",
    author: A.fengshier,
    summary: "\u5F55\u97F3\u8F6C\u6587\u5B57\u540E\u600E\u4E48\u63D0\u70BC\u51B3\u8BAE\u3001\u5F85\u529E\u548C\u8D23\u4EFB\u4EBA\uFF0C\u9644\u4E00\u5957\u53EF\u76F4\u63A5\u7528\u7684\u63D0\u793A\u8BCD\u3002",
    points: [
      "\u4F1A\u524D\uFF1A\u628A\u8BAE\u7A0B\u53D1\u7ED9\u52A9\u624B\uFF0C\u8BA9\u5B83\u751F\u6210\u5F85\u786E\u8BA4\u95EE\u9898\u6E05\u5355",
      "\u4F1A\u4E2D\uFF1A\u53EA\u8BB0\u5173\u952E\u8BCD\uFF0C\u4E0D\u8FFD\u6C42\u9010\u5B57",
      "\u4F1A\u540E\uFF1A\u8F6C\u5199\u6587\u672C + \u63D0\u793A\u8BCD\uFF0C\u4EA7\u51FA\u300C\u51B3\u8BAE / \u5F85\u529E / \u8D23\u4EFB\u4EBA / \u622A\u6B62\u65F6\u95F4\u300D\u56DB\u5217\u8868\u683C",
      "\u4EBA\u5DE5\u590D\u6838\u73AF\u8282\u4E0D\u80FD\u7701\uFF0C\u5C24\u5176\u662F\u6570\u5B57\u548C\u4EBA\u540D"
    ],
    usage: "\u6D89\u53CA\u654F\u611F\u8BAE\u9898\u7684\u4F1A\u8BAE\u4E0D\u8981\u5916\u4F20\u5F55\u97F3\uFF0C\u6309\u516C\u53F8\u89C4\u5B9A\u5904\u7406\u3002",
    tags: ["\u4F1A\u8BAE\u7EAA\u8981", "AI", "\u6D41\u7A0B"],
    reads: 2910,
    favs: 338,
    rating: 4.5,
    ratingCount: 96,
    status: "normal",
    hot: false,
    createdAt: "2026-05-15",
    acquire: acquire("ai-meeting-notes", "ai-meeting-notes", DOC_GUIDE)
  },
  {
    id: "p11",
    type: "skill",
    title: "\u62A5\u9500\u5355\u636E\u81EA\u52A8\u586B\u5145\u811A\u672C",
    category: "\u81EA\u52A8\u5316\u811A\u672C",
    author: A.zhoujiu,
    summary: "\u628A\u53D1\u7968\u4FE1\u606F\u8868\u4E00\u952E\u8F6C\u6210\u62A5\u9500\u7CFB\u7EDF\u8981\u6C42\u7684\u5BFC\u5165\u683C\u5F0F\uFF0C\u5B57\u6BB5\u6821\u9A8C\u4E0D\u901A\u8FC7\u4F1A\u76F4\u63A5\u6807\u7EA2\u3002",
    points: [
      "\u5185\u7F6E\u5B57\u6BB5\u6620\u5C04\u8868\uFF0C\u9002\u914D\u73B0\u884C\u62A5\u9500\u6A21\u677F",
      "\u91D1\u989D\u3001\u7A0E\u53F7\u3001\u65E5\u671F\u683C\u5F0F\u81EA\u52A8\u89C4\u6574",
      "\u6821\u9A8C\u5931\u8D25\u7684\u884C\u4F1A\u9AD8\u4EAE\u5E76\u7ED9\u51FA\u539F\u56E0\uFF0C\u4E0D\u9759\u9ED8\u4E22\u6570\u636E",
      "\u8F93\u51FA\u6587\u4EF6\u53EF\u76F4\u63A5\u5BFC\u5165\uFF0C\u4E0D\u9700\u8981\u518D\u624B\u6539"
    ],
    usage: "\u4EC5\u505A\u683C\u5F0F\u8F6C\u6362\uFF0C\u4E0D\u63A5\u89E6\u4EFB\u4F55\u62A5\u9500\u7CFB\u7EDF\u8D26\u53F7\u3002",
    tags: ["\u62A5\u9500", "\u8868\u683C", "\u6821\u9A8C"],
    reads: 1670,
    favs: 208,
    rating: 4.2,
    ratingCount: 54,
    status: "normal",
    hot: false,
    createdAt: "2026-05-18",
    acquire: acquire("expense-filler", "expense-filler", COMMON_GUIDE)
  },
  {
    id: "p12",
    type: "skill",
    title: "\u6570\u636E\u8131\u654F\u5DE5\u5177\uFF08\u7EAF\u672C\u5730\u8FD0\u884C\uFF09",
    category: "\u5B89\u5168\u5408\u89C4",
    author: A.lisi,
    summary: "\u624B\u673A\u53F7\u3001\u90AE\u7BB1\u3001\u59D3\u540D\u3001\u8BC1\u4EF6\u53F7\u4E00\u952E\u8131\u654F\uFF0C\u652F\u6301\u4FDD\u7559\u683C\u5F0F\uFF0C\u65B9\u4FBF\u505A\u6D4B\u8BD5\u6570\u636E\u3002",
    points: [
      "\u652F\u6301\u63A9\u7801\u3001\u54C8\u5E0C\u3001\u5047\u540D\u66FF\u6362\u4E09\u79CD\u8131\u654F\u7B56\u7565",
      "\u4FDD\u7559\u5B57\u6BB5\u957F\u5EA6\u4E0E\u683C\u5F0F\uFF0C\u4E0D\u5F71\u54CD\u4E0B\u6E38\u7A0B\u5E8F\u89E3\u6790",
      "\u5168\u7A0B\u672C\u5730\u5904\u7406\uFF0C\u4E0D\u4EA7\u751F\u4EFB\u4F55\u7F51\u7EDC\u8BF7\u6C42",
      "\u9644\u4E00\u4EFD\u300C\u54EA\u4E9B\u5B57\u6BB5\u5FC5\u987B\u8131\u654F\u300D\u7684\u5BF9\u7167\u8868"
    ],
    usage: "\u5BF9\u5916\u63D0\u4F9B\u4EFB\u4F55\u6837\u4F8B\u6570\u636E\u524D\uFF0C\u8BF7\u5148\u8DD1\u4E00\u904D\u672C\u5DE5\u5177\u3002",
    tags: ["\u8131\u654F", "\u6570\u636E\u5B89\u5168", "\u672C\u5730"],
    reads: 2480,
    favs: 397,
    rating: 4.8,
    ratingCount: 111,
    status: "normal",
    hot: false,
    createdAt: "2026-05-22",
    reviewResult: "approved",
    acquire: acquire("data-masking-tool", "data-masking-tool", COMMON_GUIDE)
  },
  {
    id: "p13",
    type: "skill",
    title: "\u5FEB\u6377\u952E\u901F\u67E5\u5361\uFF1AMac / Windows \u53CC\u7248\u672C",
    category: "\u6548\u7387\u5DE5\u5177",
    author: A.zhaoliu,
    summary: "\u628A\u65E5\u5E38\u6700\u5E38\u7528\u7684 60 \u4E2A\u5FEB\u6377\u952E\u505A\u6210\u4E00\u9875 A4\uFF0C\u6253\u5370\u51FA\u6765\u8D34\u663E\u793A\u5668\u65C1\u8FB9\u3002",
    points: [
      "\u6309\u300C\u7A97\u53E3 / \u6587\u672C / \u6D4F\u89C8\u5668 / \u529E\u516C\u8F6F\u4EF6\u300D\u56DB\u7C7B\u5206\u7EC4",
      "Mac \u4E0E Windows \u5E76\u6392\u5BF9\u7167\uFF0C\u6362\u8BBE\u5907\u4E0D\u7528\u91CD\u65B0\u8BB0",
      "\u6807\u6CE8\u4E86 12 \u4E2A\u300C\u5B66\u4F1A\u5C31\u56DE\u4E0D\u53BB\u300D\u7684\u9AD8\u4EF7\u503C\u5FEB\u6377\u952E",
      "\u63D0\u4F9B\u53EF\u7F16\u8F91\u6E90\u6587\u4EF6\uFF0C\u53EF\u52A0\u81EA\u5DF1\u56E2\u961F\u7684\u5E38\u7528\u9879"
    ],
    usage: "\u5EFA\u8BAE\u6BCF\u5468\u4E3B\u653B 5 \u4E2A\uFF0C\u4E24\u5468\u5C31\u80FD\u5F62\u6210\u808C\u8089\u8BB0\u5FC6\u3002",
    tags: ["\u5FEB\u6377\u952E", "\u901F\u67E5", "\u6253\u5370"],
    reads: 4020,
    favs: 512,
    rating: 4.4,
    ratingCount: 133,
    status: "normal",
    hot: false,
    createdAt: "2026-05-24",
    acquire: acquire("shortcut-cheatsheet", "shortcut-cheatsheet", DOC_GUIDE)
  },
  {
    id: "p14",
    type: "skill",
    title: "\u7ADE\u54C1\u8C03\u7814\u6A21\u677F\u4E0E\u6253\u5206\u8868",
    category: "\u6587\u6863\u6A21\u677F",
    author: A.sunba,
    summary: "\u7ED3\u6784\u5316\u62C6\u89E3\u7ADE\u54C1\u7684\u529F\u80FD\u3001\u5B9A\u4EF7\u3001\u53E3\u7891\uFF0C\u7528\u52A0\u6743\u6253\u5206\u628A\u4E3B\u89C2\u5224\u65AD\u91CF\u5316\u3002",
    points: [
      "\u7EF4\u5EA6\u62C6\u5230 5 \u5927\u7C7B 23 \u5C0F\u9879\uFF0C\u907F\u514D\u53EA\u770B\u8868\u9762\u529F\u80FD",
      "\u6743\u91CD\u53EF\u8C03\uFF0C\u4E0D\u540C\u9636\u6BB5\u5173\u6CE8\u70B9\u4E0D\u540C",
      "\u9644\u4FE1\u606F\u6765\u6E90\u8BB0\u5F55\u680F\uFF0C\u65B9\u4FBF\u590D\u67E5",
      "\u8F93\u51FA\u4E00\u9875\u7EB8\u7ED3\u8BBA\u9875\uFF0C\u76F4\u63A5\u8FDB\u6C47\u62A5"
    ],
    usage: "\u6253\u5206\u524D\u5148\u8DDF\u56E2\u961F\u5BF9\u9F50\u6743\u91CD\uFF0C\u5426\u5219\u7ED3\u8BBA\u4F1A\u6253\u67B6\u3002",
    tags: ["\u7ADE\u54C1", "\u8C03\u7814", "\u6253\u5206"],
    reads: 1890,
    favs: 233,
    rating: 4.3,
    ratingCount: 58,
    status: "normal",
    hot: false,
    createdAt: "2026-05-26",
    acquire: acquire("competitor-research-kit", "competitor-research", DOC_GUIDE)
  },
  {
    id: "p15",
    type: "skill",
    title: "\u524D\u7AEF\u57CB\u70B9\u81EA\u67E5\u811A\u672C",
    category: "\u81EA\u52A8\u5316\u811A\u672C",
    author: A.zhangsan,
    summary: "\u4E0A\u7EBF\u524D\u8DD1\u4E00\u904D\uFF0C\u68C0\u67E5\u57CB\u70B9\u662F\u5426\u6F0F\u62A5\u3001\u91CD\u590D\u62A5\u3001\u53C2\u6570\u7F3A\u5931\uFF0C\u8F93\u51FA\u4E00\u4EFD\u4F53\u68C0\u62A5\u544A\u3002",
    points: [
      "\u9759\u6001\u626B\u63CF\u4EE3\u7801\u4E2D\u7684\u57CB\u70B9\u8C03\u7528\uFF0C\u6BD4\u5BF9\u57CB\u70B9\u9700\u6C42\u8868",
      "\u8FD0\u884C\u65F6\u62E6\u622A\u4E0A\u62A5\u8BF7\u6C42\uFF0C\u7EDF\u8BA1\u89E6\u53D1\u6B21\u6570\u4E0E\u53C2\u6570\u5B8C\u6574\u5EA6",
      "\u8F93\u51FA HTML \u62A5\u544A\uFF0C\u95EE\u9898\u9879\u53EF\u70B9\u51FB\u8DF3\u5230\u6E90\u7801\u4F4D\u7F6E",
      "\u652F\u6301\u914D\u7F6E\u5FFD\u7565\u6E05\u5355\uFF0C\u907F\u514D\u8BEF\u62A5\u5237\u5C4F"
    ],
    usage: "\u5EFA\u8BAE\u63A5\u8FDB\u63D0\u6D4B\u6D41\u7A0B\uFF0C\u4F5C\u4E3A\u4E00\u9053\u81EA\u52A8\u5316\u5361\u53E3\u3002",
    tags: ["\u57CB\u70B9", "\u524D\u7AEF", "\u8D28\u91CF"],
    reads: 1420,
    favs: 176,
    rating: 4.5,
    ratingCount: 47,
    status: "normal",
    hot: false,
    createdAt: "2026-05-30",
    acquire: acquire("tracking-lint", "tracking-lint", COMMON_GUIDE)
  },
  {
    id: "p16",
    type: "experience",
    title: "\u6211\u505A\u4E86\u4E09\u5E74\u98CE\u63A7\u6A21\u578B\u7684\u8E29\u5751\u8BB0\u5F55",
    category: "\u6570\u636E\u5206\u6790",
    author: A.lisi,
    summary: "\u6837\u672C\u7A7F\u8D8A\u3001\u6807\u7B7E\u5B9A\u4E49\u53CD\u590D\u3001\u4E0A\u7EBF\u540E\u8870\u51CF\u2014\u2014\u628A\u4E09\u5E74\u91CC\u6700\u75BC\u7684\u516D\u4E2A\u5751\u644A\u5F00\u8BB2\u3002",
    points: [
      "\u5751\u4E00\uFF1A\u7279\u5F81\u91CC\u6DF7\u8FDB\u4E86\u672A\u6765\u4FE1\u606F\uFF0C\u79BB\u7EBF\u6307\u6807\u6F02\u4EAE\u4E0A\u7EBF\u5C31\u5D29",
      "\u5751\u4E8C\uFF1A\u574F\u6837\u672C\u5B9A\u4E49\u6362\u4E86\u4E09\u6B21\uFF0C\u524D\u9762\u7684\u5B9E\u9A8C\u5168\u90E8\u4F5C\u5E9F",
      "\u5751\u4E09\uFF1A\u53EA\u770B AUC \u4E0D\u770B\u5206\u6570\u5206\u5E03\uFF0C\u7B56\u7565\u540C\u5B66\u6839\u672C\u6CA1\u6CD5\u7528",
      "\u5751\u56DB\uFF1A\u6A21\u578B\u4E0A\u7EBF\u540E\u6CA1\u6709\u76D1\u63A7\uFF0C\u8870\u51CF\u4E86\u4E24\u4E2A\u6708\u624D\u53D1\u73B0"
    ],
    usage: "\u5EFA\u8BAE\u65B0\u5165\u884C\u7684\u540C\u5B66\u5148\u770B\u8FD9\u7BC7\uFF0C\u518D\u770B\u6559\u79D1\u4E66\u3002",
    tags: ["\u98CE\u63A7", "\u5EFA\u6A21", "\u590D\u76D8"],
    reads: 5640,
    favs: 831,
    rating: 4.9,
    ratingCount: 218,
    status: "normal",
    hot: true,
    createdAt: "2026-06-05",
    reviewResult: "approved",
    acquire: acquire("risk-model-lessons", "risk-model-lessons", DOC_GUIDE)
  },
  {
    id: "p17",
    type: "experience",
    title: "\u5B9E\u4E60\u751F\u89C6\u89D2\uFF1A\u5982\u4F55\u5FEB\u901F\u878D\u5165\u56E2\u961F",
    category: "\u65B0\u4EBA\u6307\u5357",
    author: A.zhaoliu,
    summary: "\u4E00\u4E2A\u5B9E\u4E60\u751F\u7684\u4E09\u4E2A\u6708\u89C2\u5BDF\uFF1A\u4E3B\u52A8\u95EE\u3001\u5FEB\u901F\u53CD\u9988\u3001\u522B\u6015\u8BF4\u4E0D\u4F1A\u3002",
    points: [
      "\u7B2C\u4E00\u5468\u628A\u6240\u6709\u4EBA\u7684\u540D\u5B57\u548C\u804C\u8D23\u8BB0\u4F4F\uFF0C\u6BD4\u4EC0\u4E48\u90FD\u7BA1\u7528",
      "\u4EFB\u52A1\u5361\u4F4F\u8D85\u8FC7\u534A\u5C0F\u65F6\u5C31\u8981\u540C\u6B65\uFF0C\u4E0D\u8981\u618B\u5230 deadline",
      "\u6BCF\u6B21\u4EA4\u4ED8\u9644\u4E00\u53E5\u300C\u6211\u662F\u600E\u4E48\u60F3\u7684\u300D\uFF0C\u522B\u4EBA\u624D\u77E5\u9053\u600E\u4E48\u5E2E\u4F60",
      "\u4E3B\u52A8\u8BA4\u9886\u6CA1\u4EBA\u505A\u7684\u5C0F\u4E8B\uFF0C\u4FE1\u4EFB\u662F\u6512\u51FA\u6765\u7684"
    ],
    usage: "\u5199\u7ED9\u540C\u4E3A\u5B9E\u4E60\u751F\u7684\u4F19\u4F34\uFF0C\u4E5F\u6B22\u8FCE\u5E26\u6559\u8001\u5E08\u63D0\u610F\u89C1\u3002",
    tags: ["\u5B9E\u4E60", "\u878D\u5165", "\u6C9F\u901A"],
    reads: 2210,
    favs: 296,
    rating: 4.6,
    ratingCount: 82,
    status: "normal",
    hot: false,
    createdAt: "2026-06-08",
    acquire: acquire("intern-notes", "intern-notes", DOC_GUIDE)
  },
  {
    id: "p18",
    type: "skill",
    title: "\u56FE\u6807\u5E93\u4E0E\u63D2\u753B\u8D44\u6E90\u5408\u96C6",
    category: "\u8BBE\u8BA1\u7D20\u6750",
    author: A.zhengshiyi,
    summary: "\u6574\u7406\u4E86\u53EF\u5546\u7528\u7684\u56FE\u6807\u4E0E\u63D2\u753B\u6765\u6E90\uFF0C\u6807\u6CE8\u6388\u6743\u7C7B\u578B\uFF0C\u907F\u514D\u8E29\u7248\u6743\u5751\u3002",
    points: [
      "\u6309\u7EBF\u6027\u3001\u9762\u6027\u30013D \u4E09\u7C7B\u6574\u7406\uFF0C\u5171 12 \u4E2A\u6765\u6E90",
      "\u6BCF\u4E2A\u6765\u6E90\u6807\u6CE8\u6388\u6743\u7C7B\u578B\u4E0E\u662F\u5426\u9700\u8981\u7F72\u540D",
      "\u9644\u5185\u90E8\u5DF2\u8D2D\u6388\u6743\u6E05\u5355\uFF0C\u80FD\u7701\u5219\u7701",
      "\u7ED9\u51FA\u7EDF\u4E00\u7684\u5BFC\u51FA\u89C4\u683C\u5EFA\u8BAE\uFF0C\u907F\u514D\u5C3A\u5BF8\u6DF7\u4E71"
    ],
    usage: "\u4F7F\u7528\u524D\u52A1\u5FC5\u786E\u8BA4\u6388\u6743\u8303\u56F4\uFF0C\u5546\u7528\u7D20\u6750\u4E0D\u8981\u968F\u624B\u4ECE\u641C\u7D22\u5F15\u64CE\u6293\u3002",
    tags: ["\u56FE\u6807", "\u63D2\u753B", "\u7248\u6743"],
    reads: 2050,
    favs: 318,
    rating: 4.5,
    ratingCount: 74,
    status: "normal",
    hot: false,
    createdAt: "2026-06-10",
    acquire: acquire("icon-illustration-pack", "icon-illustration-pack", DOC_GUIDE)
  },
  {
    id: "p19",
    type: "skill",
    title: "\u90AE\u4EF6\u793C\u4EEA\u4E0E\u6A21\u677F 20 \u4F8B",
    category: "\u6587\u6863\u6A21\u677F",
    author: A.wangwu,
    summary: "\u5BF9\u5185\u5BF9\u5916\u3001\u50AC\u529E\u81F4\u6B49\u3001\u8DE8\u90E8\u95E8\u534F\u4F5C\uFF0C20 \u4E2A\u9AD8\u9891\u573A\u666F\u5404\u4E00\u4EFD\u53EF\u76F4\u63A5\u6539\u7684\u6A21\u677F\u3002",
    points: [
      "\u4E3B\u9898\u884C\u5199\u6CD5\u6709\u4E13\u95E8\u4E00\u8282\uFF0C\u51B3\u5B9A\u4E86\u5BF9\u65B9\u70B9\u4E0D\u70B9\u5F00",
      "\u50AC\u529E\u90AE\u4EF6\u7ED9\u4E86\u4E09\u79CD\u8BED\u6C14\u68AF\u5EA6\uFF0C\u6309\u5173\u7CFB\u4EB2\u758F\u9009",
      "\u9644\u300C\u4E0D\u8BE5\u51FA\u73B0\u5728\u90AE\u4EF6\u91CC\u7684\u516D\u79CD\u8868\u8FBE\u300D",
      "\u6BCF\u4EFD\u6A21\u677F\u90FD\u6709\u4E2D\u82F1\u53CC\u7248"
    ],
    usage: "\u5BF9\u5916\u90AE\u4EF6\u53D1\u9001\u524D\u5EFA\u8BAE\u8BF7\u4E3B\u7BA1\u8FC7\u4E00\u904D\u3002",
    tags: ["\u90AE\u4EF6", "\u6C9F\u901A", "\u6A21\u677F"],
    reads: 1760,
    favs: 214,
    rating: 4.2,
    ratingCount: 52,
    status: "normal",
    hot: false,
    createdAt: "2026-06-12",
    acquire: acquire("email-templates", "email-templates-20", DOC_GUIDE)
  },
  {
    id: "p20",
    type: "experience",
    title: "\u7528 AI \u6279\u91CF\u751F\u6210\u6D4B\u8BD5\u7528\u4F8B\u7684\u7ECF\u9A8C",
    category: "AI \u63D0\u6548",
    author: A.zhangsan,
    summary: "\u4ECE\u9700\u6C42\u6587\u6863\u76F4\u63A5\u4EA7\u51FA\u7528\u4F8B\u9AA8\u67B6\uFF0C\u4EBA\u5DE5\u53EA\u8865\u8FB9\u754C\u573A\u666F\uFF0C\u7528\u4F8B\u7F16\u5199\u65F6\u95F4\u4E0B\u964D\u516D\u6210\u3002",
    points: [
      "\u5148\u8BA9\u52A9\u624B\u628A\u9700\u6C42\u62C6\u6210\u300C\u529F\u80FD\u70B9\u6811\u300D\uFF0C\u518D\u9010\u70B9\u751F\u6210\u7528\u4F8B",
      "\u5F3A\u5236\u8981\u6C42\u8F93\u51FA\u7B49\u4EF7\u7C7B\u4E0E\u8FB9\u754C\u503C\u4E24\u7C7B\u7528\u4F8B",
      "\u4EBA\u5DE5\u91CD\u70B9\u8865\u5F02\u5E38\u6D41\u4E0E\u5E76\u53D1\u573A\u666F\uFF0C\u8FD9\u5757 AI \u5BB9\u6613\u6F0F",
      "\u751F\u6210\u7ED3\u679C\u7EDF\u4E00\u5BFC\u5165\u7528\u4F8B\u7BA1\u7406\u5E73\u53F0\u524D\u5148\u53BB\u91CD"
    ],
    usage: "\u9700\u6C42\u6587\u6863\u542B\u654F\u611F\u4FE1\u606F\u65F6\uFF0C\u8BF7\u5148\u8131\u654F\u518D\u4F7F\u7528\u3002",
    tags: ["\u6D4B\u8BD5", "AI", "\u7528\u4F8B"],
    reads: 0,
    favs: 0,
    rating: 0,
    ratingCount: 0,
    status: "pending-review",
    hot: false,
    createdAt: "2026-06-18",
    acquire: acquire("ai-testcase-gen", "ai-testcase-gen", DOC_GUIDE)
  },
  {
    id: "p21",
    type: "skill",
    title: "\u5BA2\u6237\u4FE1\u606F\u5904\u7406\u7EA2\u7EBF\u8BF4\u660E",
    category: "\u5B89\u5168\u5408\u89C4",
    author: A.lisi,
    summary: "\u54EA\u4E9B\u5B57\u6BB5\u7EDD\u5BF9\u4E0D\u80FD\u843D\u5730\u3001\u4E0D\u80FD\u622A\u56FE\u3001\u4E0D\u80FD\u5916\u53D1\uFF0C\u7528\u771F\u5B9E\u5904\u7F5A\u6848\u4F8B\u8BB2\u6E05\u8FB9\u754C\u3002",
    points: [
      "\u5217\u51FA\u4E03\u7C7B\u5FC5\u987B\u6700\u5C0F\u5316\u5904\u7406\u7684\u5B57\u6BB5",
      "\u8BF4\u660E\u300C\u770B\u5F97\u5230\u300D\u4E0D\u7B49\u4E8E\u300C\u53EF\u4EE5\u590D\u5236\u300D",
      "\u7ED9\u51FA\u4E09\u4E2A\u5185\u90E8\u901A\u62A5\u6848\u4F8B\u7684\u5904\u7F6E\u8FC7\u7A0B",
      "\u9644\u81EA\u67E5\u8868\uFF0C\u6BCF\u5B63\u5EA6\u8FC7\u4E00\u904D"
    ],
    usage: "\u672C\u6587\u4E3A\u5408\u89C4\u63D0\u793A\uFF0C\u6700\u7EC8\u4EE5\u516C\u53F8\u6B63\u5F0F\u5236\u5EA6\u6587\u4EF6\u4E3A\u51C6\u3002",
    tags: ["\u5408\u89C4", "\u7EA2\u7EBF", "\u5BA2\u6237\u4FE1\u606F"],
    reads: 0,
    favs: 0,
    rating: 0,
    ratingCount: 0,
    status: "pending-review",
    hot: false,
    createdAt: "2026-06-19",
    acquire: acquire("customer-data-redline", "customer-data-redline", DOC_GUIDE)
  },
  {
    id: "p22",
    type: "skill",
    title: "\u4F1A\u8BAE\u5BA4\u4E0E\u6253\u5370\u673A\u9884\u5B9A\u5C0F\u5DE5\u5177",
    category: "\u6548\u7387\u5DE5\u5177",
    author: A.fengshier,
    summary: "\u628A\u5E38\u7528\u4F1A\u8BAE\u5BA4\u7684\u7A7A\u95F2\u65F6\u6BB5\u62C9\u6210\u4E00\u5F20\u7518\u7279\u56FE\uFF0C\u4E0D\u7528\u4E00\u4E2A\u4E2A\u70B9\u8FDB\u53BB\u770B\u3002",
    points: [
      "\u8BFB\u53D6\u672C\u5730\u5BFC\u51FA\u7684\u6392\u671F\u8868\uFF0C\u751F\u6210\u53EF\u89C6\u5316\u65F6\u95F4\u8F74",
      "\u652F\u6301\u6309\u697C\u5C42\u3001\u5BB9\u7EB3\u4EBA\u6570\u7B5B\u9009",
      "\u6807\u51FA\u8FDE\u7EED\u7A7A\u95F2\u8D85\u8FC7 2 \u5C0F\u65F6\u7684\u65F6\u6BB5\uFF0C\u65B9\u4FBF\u7EA6\u957F\u4F1A",
      "\u6253\u5370\u673A\u961F\u5217\u957F\u5EA6\u4E5F\u4E00\u5E76\u5C55\u793A"
    ],
    usage: "\u6570\u636E\u6765\u81EA\u624B\u52A8\u5BFC\u51FA\u7684\u6392\u671F\u6587\u4EF6\uFF0C\u5DE5\u5177\u4E0D\u76F4\u8FDE\u4EFB\u4F55\u7CFB\u7EDF\u3002",
    tags: ["\u4F1A\u8BAE\u5BA4", "\u6392\u671F", "\u53EF\u89C6\u5316"],
    reads: 0,
    favs: 0,
    rating: 0,
    ratingCount: 0,
    status: "pending-review",
    hot: false,
    createdAt: "2026-06-20",
    acquire: acquire("room-booking-view", "room-booking-view", COMMON_GUIDE)
  },
  {
    id: "p23",
    type: "skill",
    title: "\u79BB\u804C\u4EA4\u63A5\u6E05\u5355\uFF08\u4E2A\u4EBA\u6574\u7406\u7248\uFF09",
    category: "\u6587\u6863\u6A21\u677F",
    author: A.wangwu,
    summary: "\u8D26\u53F7\u3001\u6587\u6863\u3001\u5728\u9014\u4E8B\u9879\u3001\u5BF9\u63A5\u4EBA\uFF0C\u4E00\u5F20\u8868\u4EA4\u63A5\u5E72\u51C0\uFF0C\u4E0D\u7ED9\u540C\u4E8B\u7559\u5751\u3002",
    points: [
      "\u6309\u300C\u8D26\u53F7\u6743\u9650 / \u6587\u6863\u8D44\u4EA7 / \u5728\u9014\u4E8B\u9879 / \u5173\u7CFB\u4EBA\u300D\u56DB\u5757\u62C6",
      "\u6BCF\u9879\u90FD\u8981\u5199\u660E\u63A5\u624B\u4EBA\u4E0E\u5B8C\u6210\u65F6\u95F4",
      "\u9644\u4E00\u4EFD\u300C\u6700\u540E\u4E00\u5468\u65F6\u95F4\u5B89\u6392\u300D\u5EFA\u8BAE",
      "\u542B\u79BB\u804C\u9762\u8C08\u53EF\u4EE5\u804A\u4EC0\u4E48\u7684\u63D0\u793A"
    ],
    usage: "\u5B9E\u9645\u6D41\u7A0B\u4EE5\u516C\u53F8\u6B63\u5F0F\u79BB\u804C\u5236\u5EA6\u4E3A\u51C6\uFF0C\u672C\u8868\u4EC5\u4F5C\u4E2A\u4EBA\u81EA\u67E5\u3002",
    tags: ["\u79BB\u804C", "\u4EA4\u63A5", "\u6E05\u5355"],
    reads: 940,
    favs: 121,
    rating: 4.1,
    ratingCount: 33,
    status: "removed",
    hot: false,
    createdAt: "2026-03-11",
    acquire: acquire("handover-checklist", "handover-checklist", DOC_GUIDE)
  },
  {
    id: "p24",
    type: "skill",
    title: "\u67D0\u7B2C\u4E09\u65B9\u63D2\u4EF6\u7684\u7834\u89E3\u5B89\u88C5\u6559\u7A0B",
    category: "\u6548\u7387\u5DE5\u5177",
    author: A.zhaoliu,
    summary: "\uFF08\u8BE5\u5185\u5BB9\u56E0\u6D89\u53CA\u8F6F\u4EF6\u6388\u6743\u98CE\u9669\uFF0C\u5DF2\u88AB\u7BA1\u7406\u5458\u4E0B\u67B6\uFF0C\u4EC5\u5728\u540E\u53F0\u7559\u6863\u3002\uFF09",
    points: [
      "\u5185\u5BB9\u6D89\u53CA\u7ED5\u8FC7\u8F6F\u4EF6\u6388\u6743\u6821\u9A8C\uFF0C\u5B58\u5728\u6CD5\u5F8B\u4E0E\u5B89\u5168\u98CE\u9669",
      "\u516C\u53F8\u5DF2\u91C7\u8D2D\u540C\u7C7B\u6B63\u7248\u5DE5\u5177\uFF0C\u53EF\u901A\u8FC7 IT \u670D\u52A1\u53F0\u7533\u8BF7",
      "\u76F8\u5173\u8BA8\u8BBA\u8BF7\u8F6C\u5230\u300C\u6B63\u7248\u5DE5\u5177\u7533\u8BF7\u6307\u5357\u300D\u5E16"
    ],
    usage: "\u672C\u6761\u76EE\u4EC5\u4F5C\u4E3A\u5BA1\u6838\u6848\u4F8B\u7559\u5B58\uFF0C\u4E0D\u63D0\u4F9B\u4EFB\u4F55\u83B7\u53D6\u65B9\u5F0F\u3002",
    tags: ["\u98CE\u9669\u5185\u5BB9", "\u5DF2\u4E0B\u67B6"],
    reads: 320,
    favs: 12,
    rating: 2.1,
    ratingCount: 9,
    status: "taken-down",
    hot: false,
    createdAt: "2026-03-22",
    reviewResult: "taken-down",
    acquire: acquire("removed-content", "unavailable", ["\u8BE5\u5185\u5BB9\u5DF2\u4E0B\u67B6\uFF0C\u65E0\u6CD5\u83B7\u53D6\u3002"])
  },
  {
    id: "p25",
    type: "skill",
    title: "\u5185\u90E8\u6570\u636E\u5BFC\u51FA\u5C0F\u811A\u672C\uFF08\u672A\u8131\u654F\u7248\uFF09",
    category: "\u81EA\u52A8\u5316\u811A\u672C",
    author: A.qianqi,
    summary: "\uFF08\u8BE5\u5185\u5BB9\u56E0\u672A\u505A\u8131\u654F\u5904\u7406\uFF0C\u5DF2\u88AB\u7BA1\u7406\u5458\u4E0B\u67B6\uFF0C\u4F5C\u8005\u53EF\u6574\u6539\u540E\u91CD\u65B0\u63D0\u4EA4\u3002\uFF09",
    points: [
      "\u5BFC\u51FA\u7ED3\u679C\u5305\u542B\u672A\u8131\u654F\u7684\u4E2A\u4EBA\u4FE1\u606F\u5B57\u6BB5",
      "\u6574\u6539\u5EFA\u8BAE\uFF1A\u63A5\u5165\u300C\u6570\u636E\u8131\u654F\u5DE5\u5177\u300D\u540E\u518D\u8F93\u51FA",
      "\u6574\u6539\u5B8C\u6210\u540E\u53EF\u91CD\u65B0\u63D0\u4EA4\u5BA1\u6838"
    ],
    usage: "\u672C\u6761\u76EE\u4EC5\u4F5C\u4E3A\u5BA1\u6838\u6848\u4F8B\u7559\u5B58\uFF0C\u4E0D\u63D0\u4F9B\u4EFB\u4F55\u83B7\u53D6\u65B9\u5F0F\u3002",
    tags: ["\u98CE\u9669\u5185\u5BB9", "\u5F85\u6574\u6539"],
    reads: 560,
    favs: 24,
    rating: 3,
    ratingCount: 14,
    status: "taken-down",
    hot: false,
    createdAt: "2026-04-02",
    reviewResult: "taken-down",
    acquire: acquire("removed-content", "unavailable", ["\u8BE5\u5185\u5BB9\u5DF2\u4E0B\u67B6\uFF0C\u65E0\u6CD5\u83B7\u53D6\u3002"])
  },
  {
    id: "p26",
    type: "experience",
    title: "\u8DE8\u90E8\u95E8\u534F\u4F5C\u7684 5 \u4E2A\u6C9F\u901A\u6A21\u677F",
    category: "\u65B0\u4EBA\u6307\u5357",
    author: A.wangwu,
    summary: "\u63D0\u9700\u6C42\u3001\u8981\u8D44\u6E90\u3001\u540C\u6B65\u98CE\u9669\u3001\u63A8\u8FDB\u5361\u70B9\u3001\u590D\u76D8\u81F4\u8C22\uFF0C\u4E94\u4E2A\u573A\u666F\u5404\u4E00\u5957\u8BDD\u672F\u3002",
    points: [
      "\u63D0\u9700\u6C42\u5148\u8BF4\u4E1A\u52A1\u4EF7\u503C\u518D\u8BF4\u505A\u4EC0\u4E48\uFF0C\u901A\u8FC7\u7387\u5B8C\u5168\u4E0D\u540C",
      "\u8981\u8D44\u6E90\u5FC5\u987B\u5E26\u4E0A\u300C\u6211\u65B9\u5DF2\u7ECF\u505A\u4E86\u4EC0\u4E48\u300D",
      "\u540C\u6B65\u98CE\u9669\u8981\u7ED9\u65B9\u6848\uFF0C\u4E0D\u8981\u53EA\u629B\u95EE\u9898",
      "\u63A8\u8FDB\u5361\u70B9\u7528\u300C\u65F6\u95F4 + \u5F71\u54CD + \u8BF7\u6C42\u300D\u4E09\u53E5\u8BDD\u8BF4\u6E05"
    ],
    usage: "\u8BDD\u672F\u53EA\u662F\u58F3\uFF0C\u771F\u8BDA\u548C\u51C6\u5907\u624D\u662F\u91CC\u5B50\u3002",
    tags: ["\u534F\u4F5C", "\u6C9F\u901A", "\u8BDD\u672F"],
    reads: 2680,
    favs: 372,
    rating: 4.6,
    ratingCount: 104,
    status: "normal",
    hot: false,
    createdAt: "2026-06-14",
    reviewResult: "approved",
    acquire: acquire("cross-team-comm", "cross-team-comm", DOC_GUIDE)
  },
  {
    id: "p27",
    type: "skill",
    title: "\u8001\u7248\u672C\u63A5\u53E3\u5BF9\u63A5\u8BF4\u660E\uFF08\u5DF2\u8FC7\u671F\uFF09",
    category: "\u6587\u6863\u6A21\u677F",
    author: A.zhangsan,
    summary: "\uFF08\u4F5C\u8005\u5DF2\u64A4\u56DE\uFF1A\u5BF9\u5E94\u63A5\u53E3\u5DF2\u4E0B\u7EBF\uFF0C\u5185\u5BB9\u4E0D\u518D\u9002\u7528\uFF0C\u907F\u514D\u8BEF\u5BFC\u4ED6\u4EBA\u3002\uFF09",
    points: [
      "\u6587\u6863\u5BF9\u5E94\u7684\u63A5\u53E3\u7248\u672C\u5DF2\u4E8E\u4E0A\u5B63\u5EA6\u4E0B\u7EBF",
      "\u65B0\u7248\u5BF9\u63A5\u65B9\u5F0F\u8BF7\u67E5\u9605\u5185\u7F51\u6280\u672F Wiki",
      "\u4FDD\u7559\u5728\u300C\u6211\u7684\u53D1\u5E03 - \u5DF2\u64A4\u56DE\u300D\u4E2D\u4F5C\u4E3A\u4E2A\u4EBA\u7559\u6863"
    ],
    usage: "\u5DF2\u64A4\u56DE\u5185\u5BB9\u4E0D\u5728\u793E\u533A\u524D\u53F0\u5C55\u793A\u3002",
    tags: ["\u5DF2\u8FC7\u671F", "\u63A5\u53E3"],
    reads: 780,
    favs: 46,
    rating: 3.6,
    ratingCount: 21,
    status: "removed",
    hot: false,
    createdAt: "2026-02-28",
    acquire: acquire("legacy-api-doc", "legacy-api-doc", DOC_GUIDE)
  },
  {
    id: "p28",
    type: "experience",
    title: "\u5185\u90E8\u8D26\u53F7\u5171\u4EAB\u7684\u4E34\u65F6\u65B9\u6848",
    category: "\u5B89\u5168\u5408\u89C4",
    author: A.zhangsan,
    summary: "\uFF08\u8BE5\u5185\u5BB9\u8FDD\u53CD\u8D26\u53F7\u7BA1\u7406\u89C4\u5B9A\uFF0C\u5DF2\u88AB\u7BA1\u7406\u5458\u4E0B\u67B6\u3002\u4F5C\u8005\u5DF2\u77E5\u6089\u5E76\u8BA4\u53EF\u5904\u7406\u7ED3\u679C\u3002\uFF09",
    points: [
      "\u8D26\u53F7\u5171\u4EAB\u8FDD\u53CD\u516C\u53F8\u8D26\u53F7\u552F\u4E00\u6027\u7BA1\u7406\u8981\u6C42",
      "\u6B63\u786E\u505A\u6CD5\u662F\u7533\u8BF7\u5B50\u8D26\u53F7\u6216\u4E34\u65F6\u6388\u6743",
      "\u672C\u6761\u76EE\u4F5C\u4E3A\u53CD\u9762\u6848\u4F8B\u4FDD\u7559\u5728\u540E\u53F0"
    ],
    usage: "\u672C\u6761\u76EE\u4EC5\u4F5C\u4E3A\u5BA1\u6838\u6848\u4F8B\u7559\u5B58\uFF0C\u4E0D\u63D0\u4F9B\u4EFB\u4F55\u83B7\u53D6\u65B9\u5F0F\u3002",
    tags: ["\u8FDD\u89C4", "\u8D26\u53F7\u7BA1\u7406"],
    reads: 410,
    favs: 8,
    rating: 2.4,
    ratingCount: 11,
    status: "taken-down",
    hot: false,
    createdAt: "2026-03-05",
    reviewResult: "taken-down",
    acquire: acquire("removed-content", "unavailable", ["\u8BE5\u5185\u5BB9\u5DF2\u4E0B\u67B6\uFF0C\u65E0\u6CD5\u83B7\u53D6\u3002"])
  },
  {
    id: "p29",
    type: "skill",
    title: "\u7528\u79C1\u4EBA\u7F51\u76D8\u5171\u4EAB\u9879\u76EE\u6587\u4EF6\u7684\u65B9\u6CD5",
    category: "\u6548\u7387\u5DE5\u5177",
    author: A.fengshier,
    summary: "\uFF08\u5BA1\u6838\u672A\u901A\u8FC7\uFF1A\u9879\u76EE\u6587\u4EF6\u5916\u53D1\u81F3\u4E2A\u4EBA\u7F51\u76D8\u5B58\u5728\u6570\u636E\u5916\u6CC4\u98CE\u9669\u3002\uFF09",
    points: [
      "\u62D2\u7EDD\u539F\u56E0\uFF1A\u8FDD\u53CD\u300A\u6570\u636E\u51FA\u57DF\u7BA1\u7406\u89C4\u8303\u300B\u7B2C 4 \u6761",
      "\u66FF\u4EE3\u65B9\u6848\uFF1A\u4F7F\u7528\u516C\u53F8\u7EDF\u4E00\u7684\u5185\u7F51\u6587\u4EF6\u5171\u4EAB\u7A7A\u95F4",
      "\u4F5C\u8005\u53EF\u4FEE\u6539\u540E\u91CD\u65B0\u63D0\u4EA4"
    ],
    usage: "\u5BA1\u6838\u672A\u901A\u8FC7\u5185\u5BB9\u4E0D\u5728\u793E\u533A\u524D\u53F0\u5C55\u793A\u3002",
    tags: ["\u5BA1\u6838\u672A\u901A\u8FC7"],
    reads: 0,
    favs: 0,
    rating: 0,
    ratingCount: 0,
    status: "rejected",
    hot: false,
    createdAt: "2026-06-11",
    reviewResult: "rejected",
    rejectReason: "\u6D89\u53CA\u6570\u636E\u51FA\u57DF\u98CE\u9669\uFF0C\u8FDD\u53CD\u300A\u6570\u636E\u51FA\u57DF\u7BA1\u7406\u89C4\u8303\u300B\u7B2C 4 \u6761\u3002",
    acquire: acquire("rejected-content", "unavailable", ["\u8BE5\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\uFF0C\u65E0\u6CD5\u83B7\u53D6\u3002"])
  },
  {
    id: "p30",
    type: "skill",
    title: "\u7ED5\u8FC7\u5BA1\u6279\u6D41\u7A0B\u7684\u63D0\u6548\u5C0F\u6280\u5DE7",
    category: "\u81EA\u52A8\u5316\u811A\u672C",
    author: A.zhaoliu,
    summary: "\uFF08\u5BA1\u6838\u672A\u901A\u8FC7\uFF1A\u5185\u5BB9\u9F13\u52B1\u89C4\u907F\u65E2\u5B9A\u5BA1\u6279\u6D41\u7A0B\uFF0C\u4E0D\u7B26\u5408\u793E\u533A\u89C4\u8303\u3002\uFF09",
    points: [
      "\u62D2\u7EDD\u539F\u56E0\uFF1A\u5185\u5BB9\u5F15\u5BFC\u89C4\u907F\u5185\u63A7\u6D41\u7A0B",
      "\u5982\u679C\u6D41\u7A0B\u786E\u5B9E\u81C3\u80BF\uFF0C\u5EFA\u8BAE\u8D70\u6D41\u7A0B\u4F18\u5316\u5EFA\u8BAE\u901A\u9053",
      "\u4F5C\u8005\u53EF\u8C03\u6574\u89D2\u5EA6\u540E\u91CD\u65B0\u63D0\u4EA4"
    ],
    usage: "\u5BA1\u6838\u672A\u901A\u8FC7\u5185\u5BB9\u4E0D\u5728\u793E\u533A\u524D\u53F0\u5C55\u793A\u3002",
    tags: ["\u5BA1\u6838\u672A\u901A\u8FC7"],
    reads: 0,
    favs: 0,
    rating: 0,
    ratingCount: 0,
    status: "rejected",
    hot: false,
    createdAt: "2026-06-13",
    reviewResult: "rejected",
    rejectReason: "\u5185\u5BB9\u5F15\u5BFC\u89C4\u907F\u5185\u63A7\u5BA1\u6279\u6D41\u7A0B\uFF0C\u4E0D\u7B26\u5408\u793E\u533A\u5185\u5BB9\u89C4\u8303\u3002",
    acquire: acquire("rejected-content", "unavailable", ["\u8BE5\u5185\u5BB9\u5BA1\u6838\u672A\u901A\u8FC7\uFF0C\u65E0\u6CD5\u83B7\u53D6\u3002"])
  }
];
var COMMENTS = {
  p01: [
    { id: "c-p01-1", author: A.sunba, content: "\u6628\u5929\u6574\u7406\u4E24\u5343\u591A\u4E2A\u4EA4\u4ED8\u6587\u4EF6\uFF0C\u4E24\u5206\u949F\u641E\u5B9A\uFF0C\u9884\u89C8\u529F\u80FD\u5F88\u8D34\u5FC3\u3002", at: "2026-06-15 10:22", rating: 5 },
    { id: "c-p01-2", author: A.zhaoliu, content: "\u56DE\u6EDA\u6551\u4E86\u6211\u4E00\u547D\uFF0C\u8BEF\u6539\u4E86\u4E00\u6574\u4E2A\u76EE\u5F55\u8FD8\u80FD\u9000\u56DE\u53BB\u3002", at: "2026-06-16 09:41", rating: 5 },
    { id: "c-p01-3", author: A.zhengshiyi, content: "\u5E0C\u671B\u80FD\u652F\u6301\u6309\u6587\u4EF6\u5185\u5BB9\u91CC\u7684\u7F16\u53F7\u91CD\u547D\u540D\uFF0C\u8BBE\u8BA1\u7A3F\u573A\u666F\u4F1A\u66F4\u597D\u7528\u3002", at: "2026-06-17 14:08", rating: 4 },
    { id: "c-p01-4", author: A.zhoujiu, content: "\u5728 Windows \u4E0A\u8DD1\u8981\u6CE8\u610F\u8DEF\u5F84\u91CC\u522B\u6709\u4E2D\u6587\u7A7A\u683C\uFF0C\u5176\u4F59\u6CA1\u95EE\u9898\u3002", at: "2026-06-18 16:30", rating: 4 }
  ],
  p02: [
    { id: "c-p02-1", author: A.wangwu, content: "\u975E\u6280\u672F\u5C97\u4E5F\u80FD\u770B\u61C2\uFF0C\u6211\u4EEC\u7EC4\u5DF2\u7ECF\u62FF\u53BB\u505A\u6708\u5EA6\u6C47\u62A5\u4E86\u3002", at: "2026-06-10 11:05", rating: 5 },
    { id: "c-p02-2", author: A.zhoujiu, content: "\u65E5\u671F\u5206\u7EC4\u90A3\u4E2A\u5751\u6211\u8E29\u8FC7\u6574\u6574\u4E00\u5929\uFF0C\u65E9\u770B\u5230\u8FD9\u7BC7\u5C31\u597D\u4E86\u3002", at: "2026-06-12 15:47", rating: 5 },
    { id: "c-p02-3", author: A.fengshier, content: "\u5207\u7247\u5668\u8054\u52A8\u90A3\u90E8\u5206\u5EFA\u8BAE\u518D\u52A0\u4E00\u4E2A\u52A8\u56FE\uFF0C\u4F1A\u66F4\u597D\u7406\u89E3\u3002", at: "2026-06-14 09:12", rating: 4 }
  ],
  p03: [
    { id: "c-p03-1", author: A.lisi, content: "\u98CE\u9669\u6BB5\u7684\u8BC6\u522B\u51C6\u786E\u7387\u610F\u5916\u5730\u9AD8\uFF0C\u7701\u4E86\u4E0D\u5C11\u4E8B\u3002", at: "2026-06-13 17:26", rating: 5 },
    { id: "c-p03-2", author: A.zhangsan, content: "\u5EFA\u8BAE\u52A0\u4E2A\u300C\u672C\u5468\u672A\u63D0\u4EA4\u4EBA\u5458\u300D\u7684\u7EDF\u8BA1\uFF0C\u4E3B\u7BA1\u4F1A\u5F88\u9700\u8981\u3002", at: "2026-06-15 08:55", rating: 4 },
    { id: "c-p03-3", author: A.sunba, content: "\u4F5C\u8005\u672C\u4EBA\u56DE\u590D\u4E00\u4E0B\uFF1A\u5DF2\u52A0\u5165\u4E0B\u4E2A\u7248\u672C\u7684\u8BA1\u5212\u3002", at: "2026-06-15 09:30", rating: 5 }
  ],
  p04: [
    { id: "c-p04-1", author: A.qianqi, content: "\u53CD\u4F8B\u90E8\u5206\u662F\u7CBE\u534E\uFF0C\u7EC8\u4E8E\u77E5\u9053\u6211\u4EE5\u524D\u4E3A\u4EC0\u4E48\u8001\u8DD1\u504F\u4E86\u3002", at: "2026-06-16 13:18", rating: 5 },
    { id: "c-p04-2", author: A.wushi, content: "\u5408\u540C\u6458\u8981\u573A\u666F\u6211\u52A0\u4E86\u4E00\u6761\u6A21\u677F\uFF0C\u5DF2\u5728\u8BC4\u8BBA\u533A\u8D34\u51FA\uFF0C\u4F5C\u8005\u53EF\u4EE5\u6536\u7F16\u3002", at: "2026-06-17 10:40", rating: 5 },
    { id: "c-p04-3", author: A.zhaoliu, content: "\u6E10\u8FDB\u8FFD\u95EE\u90A3\u5957\u8BDD\u672F\u5BF9\u65B0\u4EBA\u7279\u522B\u53CB\u597D\u3002", at: "2026-06-18 19:02", rating: 5 },
    { id: "c-p04-4", author: A.fengshier, content: "\u5E0C\u671B\u8865\u5145\u5BA2\u670D\u5DE5\u5355\u573A\u666F\u7684\u6A21\u677F\u3002", at: "2026-06-19 11:35", rating: 4 }
  ],
  p16: [
    { id: "c-p16-1", author: A.qianqi, content: "\u6837\u672C\u7A7F\u8D8A\u90A3\u8282\u503C\u5F97\u6240\u6709\u505A\u6A21\u578B\u7684\u4EBA\u8BFB\u4E09\u904D\u3002", at: "2026-06-08 14:20", rating: 5 },
    { id: "c-p16-2", author: A.zhangsan, content: "\u76D1\u63A7\u7F3A\u5931\u7684\u95EE\u9898\u6211\u4EEC\u4E5F\u9047\u5230\u8FC7\uFF0C\u73B0\u5728\u5DF2\u7ECF\u505A\u6210\u544A\u8B66\u4E86\u3002", at: "2026-06-09 09:58", rating: 5 },
    { id: "c-p16-3", author: A.sunba, content: "\u975E\u6280\u672F\u5C97\u770B\u5B8C\u4E5F\u5927\u81F4\u660E\u767D\u4E86\u6A21\u578B\u4E3A\u4EC0\u4E48\u4F1A\u300C\u53D8\u7B28\u300D\u3002", at: "2026-06-10 16:44", rating: 4 },
    { id: "c-p16-4", author: A.zhaoliu, content: "\u60F3\u8BF7\u6559\u4E00\u4E0B\u6807\u7B7E\u5B9A\u4E49\u53CD\u590D\u7684\u65F6\u5019\uFF0C\u524D\u671F\u5B9E\u9A8C\u6709\u6CA1\u6709\u529E\u6CD5\u90E8\u5206\u590D\u7528\uFF1F", at: "2026-06-11 20:13", rating: 5 }
  ],
  p09: [
    { id: "c-p09-1", author: A.zhangsan, content: "\u6D41\u7A0B\u56FE\u76F4\u63A5\u6253\u5370\u8D34\u5899\u4E86\uFF0C\u6392\u67E5\u6548\u7387\u660E\u663E\u63D0\u5347\u3002", at: "2026-06-05 15:30", rating: 5 },
    { id: "c-p09-2", author: A.lisi, content: "\u9690\u5F0F\u8F6C\u6362\u90A3\u4E2A\u6848\u4F8B\u592A\u771F\u5B9E\u4E86\u3002", at: "2026-06-06 10:11", rating: 4 }
  ],
  p12: [
    { id: "c-p12-1", author: A.wushi, content: "\u5408\u89C4\u89D2\u5EA6\u975E\u5E38\u63A8\u8350\uFF0C\u5BF9\u5916\u6837\u4F8B\u6570\u636E\u5FC5\u987B\u8FC7\u4E00\u904D\u3002", at: "2026-06-02 09:20", rating: 5 },
    { id: "c-p12-2", author: A.qianqi, content: "\u4FDD\u7559\u683C\u5F0F\u8FD9\u70B9\u5F88\u5173\u952E\uFF0C\u4E0B\u6E38\u89E3\u6790\u4E0D\u7528\u6539\u3002", at: "2026-06-03 14:05", rating: 5 },
    { id: "c-p12-3", author: A.zhaoliu, content: "\u5047\u540D\u66FF\u6362\u7684\u8BCD\u5E93\u80FD\u4E0D\u80FD\u5F00\u653E\u81EA\u5B9A\u4E49\uFF1F", at: "2026-06-04 17:52", rating: 4 }
  ],
  p05: [
    { id: "c-p05-1", author: A.zhaoliu, content: "\u6211\u5C31\u662F\u7167\u7740\u8FD9\u4E2A\u6E05\u5355\u8FC7\u5B8C\u7B2C\u4E00\u5468\u7684\uFF0C\u975E\u5E38\u5B89\u5FC3\u3002", at: "2026-05-06 09:15", rating: 5 },
    { id: "c-p05-2", author: A.fengshier, content: "\u5EFA\u8BAE\u518D\u52A0\u4E00\u6761\uFF1A\u5C3D\u65E9\u641E\u6E05\u695A\u5404\u7CFB\u7EDF\u7684\u62A5\u969C\u5165\u53E3\u3002", at: "2026-05-08 11:42", rating: 4 }
  ]
};
var DRAFTS = [
  {
    id: "d01",
    title: "\u7070\u5EA6\u53D1\u5E03 checklist\uFF08\u5199\u4E86\u4E00\u534A\uFF09",
    category: "\u5B89\u5168\u5408\u89C4",
    type: "experience",
    updatedAt: "2026-06-17",
    words: 420
  },
  {
    id: "d02",
    title: "\u65E5\u5FD7\u68C0\u7D22\u5E38\u7528\u67E5\u8BE2\u8BED\u53E5\u5408\u96C6",
    category: "\u6570\u636E\u5206\u6790",
    type: "skill",
    updatedAt: "2026-06-19",
    words: 860
  }
];
var MY_REVIEWS = [
  {
    id: "r01",
    postId: "p16",
    postTitle: "\u6211\u505A\u4E86\u4E09\u5E74\u98CE\u63A7\u6A21\u578B\u7684\u8E29\u5751\u8BB0\u5F55",
    content: "\u76D1\u63A7\u7F3A\u5931\u7684\u95EE\u9898\u6211\u4EEC\u4E5F\u9047\u5230\u8FC7\uFF0C\u73B0\u5728\u5DF2\u7ECF\u505A\u6210\u544A\u8B66\u4E86\u3002",
    at: "2026-06-09 09:58",
    rating: 5
  },
  {
    id: "r02",
    postId: "p09",
    postTitle: "SQL \u6162\u67E5\u8BE2\u6392\u67E5\u624B\u518C",
    content: "\u6D41\u7A0B\u56FE\u76F4\u63A5\u6253\u5370\u8D34\u5899\u4E86\uFF0C\u6392\u67E5\u6548\u7387\u660E\u663E\u63D0\u5347\u3002",
    at: "2026-06-05 15:30",
    rating: 5
  }
];
var MY_RATINGS = {
  p16: 5,
  p09: 5,
  p02: 4
};
var AUDIT_LOG = [
  { id: "a01", at: "2026-06-19 16:40", actor: "\u5F20\u4E09\uFF08\u7BA1\u7406\u5458\uFF09", action: "\u4E0B\u67B6", target: "\u5185\u90E8\u8D26\u53F7\u5171\u4EAB\u7684\u4E34\u65F6\u65B9\u6848", note: "\u8FDD\u53CD\u8D26\u53F7\u552F\u4E00\u6027\u7BA1\u7406\u8981\u6C42" },
  { id: "a02", at: "2026-06-13 11:12", actor: "\u5F20\u4E09\uFF08\u7BA1\u7406\u5458\uFF09", action: "\u62D2\u7EDD", target: "\u7ED5\u8FC7\u5BA1\u6279\u6D41\u7A0B\u7684\u63D0\u6548\u5C0F\u6280\u5DE7", note: "\u5F15\u5BFC\u89C4\u907F\u5185\u63A7\u6D41\u7A0B" },
  { id: "a03", at: "2026-06-11 15:05", actor: "\u5F20\u4E09\uFF08\u7BA1\u7406\u5458\uFF09", action: "\u62D2\u7EDD", target: "\u7528\u79C1\u4EBA\u7F51\u76D8\u5171\u4EAB\u9879\u76EE\u6587\u4EF6\u7684\u65B9\u6CD5", note: "\u6570\u636E\u51FA\u57DF\u98CE\u9669" },
  { id: "a04", at: "2026-06-05 09:33", actor: "\u5F20\u4E09\uFF08\u7BA1\u7406\u5458\uFF09", action: "\u901A\u8FC7", target: "\u6211\u505A\u4E86\u4E09\u5E74\u98CE\u63A7\u6A21\u578B\u7684\u8E29\u5751\u8BB0\u5F55", note: "\u5185\u5BB9\u4F18\u8D28\uFF0C\u52A0\u7CBE\u63A8\u8350" },
  { id: "a05", at: "2026-04-02 14:28", actor: "\u5F20\u4E09\uFF08\u7BA1\u7406\u5458\uFF09", action: "\u4E0B\u67B6", target: "\u5185\u90E8\u6570\u636E\u5BFC\u51FA\u5C0F\u811A\u672C\uFF08\u672A\u8131\u654F\u7248\uFF09", note: "\u672A\u8131\u654F\uFF0C\u901A\u77E5\u4F5C\u8005\u6574\u6539" },
  { id: "a06", at: "2026-03-22 10:07", actor: "\u5F20\u4E09\uFF08\u7BA1\u7406\u5458\uFF09", action: "\u4E0B\u67B6", target: "\u67D0\u7B2C\u4E09\u65B9\u63D2\u4EF6\u7684\u7834\u89E3\u5B89\u88C5\u6559\u7A0B", note: "\u8F6F\u4EF6\u6388\u6743\u98CE\u9669" }
];
var NOTIFICATIONS = [
  { id: "n01", at: "2026-06-20 09:10", type: "review", title: "\u6709 3 \u6761\u5185\u5BB9\u7B49\u5F85\u5BA1\u6838", desc: "\u5F85\u5BA1\u961F\u5217\u5DF2\u79EF\u538B 3 \u6761\uFF0C\u8BF7\u53CA\u65F6\u5904\u7406\u3002", unread: true },
  { id: "n02", at: "2026-06-19 16:41", type: "action", title: "\u4E0B\u67B6\u5904\u7406\u5DF2\u5B8C\u6210", desc: "\u300C\u5185\u90E8\u8D26\u53F7\u5171\u4EAB\u7684\u4E34\u65F6\u65B9\u6848\u300D\u5DF2\u4E0B\u67B6\u5E76\u901A\u77E5\u4F5C\u8005\u3002", unread: true },
  { id: "n03", at: "2026-06-18 20:02", type: "report", title: "\u6536\u5230 1 \u6761\u5185\u5BB9\u4E3E\u62A5", desc: "\u6709\u7528\u6237\u53CD\u9988\u67D0\u6548\u7387\u5DE5\u5177\u5E16\u5B58\u5728\u6388\u6743\u98CE\u9669\uFF0C\u8BF7\u590D\u6838\u3002", unread: false },
  { id: "n04", at: "2026-06-15 11:20", type: "system", title: "\u654F\u611F\u8BCD\u5E93\u5DF2\u66F4\u65B0", desc: "\u672C\u6B21\u65B0\u589E 2 \u4E2A\u8BCD\u6761\uFF0C\u5DF2\u5BF9\u5B58\u91CF\u5185\u5BB9\u505A\u5168\u91CF\u91CD\u626B\u3002", unread: false }
];
var HOME_TOP10 = [
  { rank: 1, name: "\u5BA2\u6237\u8BBF\u8C08\u6574\u7406", reuse: 312, postId: null, category: "\u6587\u6863\u6A21\u677F" },
  { rank: 2, name: "\u5468\u62A5\u81EA\u52A8\u751F\u6210", reuse: 286, postId: "p03", category: "\u6548\u7387\u5DE5\u5177" },
  { rank: 3, name: "\u76D1\u7BA1\u62A5\u9001\u770B\u677F", reuse: 240, postId: null, category: "\u6570\u636E\u5206\u6790" },
  { rank: 4, name: "\u4F1A\u8BAE\u7EAA\u8981\u6574\u7406", reuse: 198, postId: "p10", category: "AI \u63D0\u6548" },
  { rank: 5, name: "\u56FE\u7247\u6279\u91CF\u5F52\u6863", reuse: 154, postId: null, category: "\u81EA\u52A8\u5316\u811A\u672C" }
];
var HOME_RECOMMENDED = [
  { id: "rec01", title: "\u6570\u636E\u770B\u677F\u6A21\u677F", desc: "\u6570\u636E\u5206\u6790 \xB7 \u6570\u636E\u7EC4-\u94B1\u4E03", postId: "p02", category: "\u6570\u636E\u5206\u6790" },
  { id: "rec02", title: "\u4F1A\u8BAE\u7EAA\u8981\u6574\u7406", desc: "AI \u63D0\u6548 \xB7 \u5BA2\u670D\u4E2D\u5FC3-\u51AF\u5341\u4E8C", postId: "p10", category: "AI \u63D0\u6548" },
  { id: "rec03", title: "\u56FE\u7247\u6279\u91CF\u5F52\u6863", desc: "\u81EA\u52A8\u5316\u811A\u672C \xB7 \u79D1\u6280\u90E8-\u5F20\u4E09", postId: "p01", category: "\u81EA\u52A8\u5316\u811A\u672C" }
];
var HOME_TAGS = [
  "\u5468\u62A5",
  "\u6570\u636E\u5206\u6790",
  "\u81EA\u52A8\u5316",
  "\u5408\u89C4\u62A5\u9001",
  "\u65B0\u4EBA\u6307\u5357",
  "\u8BBE\u8BA1\u7D20\u6750",
  "\u5B89\u5168\u8FB9\u754C",
  "AI \u63D0\u6548"
];
var HOME_SAFETY_NOTE = "\u793E\u533A\u4E0D\u6258\u7BA1\u3001\u4E0D\u5B89\u88C5\u3001\u4E0D\u8FD0\u884C Skill\uFF0C\u4EC5\u505A\u83B7\u53D6\u5BFC\u822A\uFF1B\u5185\u5BB9\u5747\u4E3A\u672C\u5730\u865A\u6784\u6837\u4F8B\uFF0C\u975E\u771F\u5B9E\u63A5\u53E3\u6570\u636E\u3002";

// src/utils/format.js
function formatCount(value = 0) {
  const n = Number(value) || 0;
  if (n < 1e3) return String(n);
  if (n < 1e4) return `${(n / 1e3).toFixed(1)}k`;
  return `${(n / 1e4).toFixed(1)}w`;
}
function formatRating(value = 0) {
  return (Number(value) || 0).toFixed(1);
}
function shortDate(dateStr = "") {
  const parts = String(dateStr).split("-");
  if (parts.length < 3) return dateStr;
  return `${parts[1]}-${parts[2]}`;
}
function uid(prefix = "x") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
function today() {
  const d = /* @__PURE__ */ new Date();
  const p = (v) => String(v).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function nowTime() {
  const d = /* @__PURE__ */ new Date();
  const p = (v) => String(v).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

// src/state/reducer.js
var AUTH_REQUIRED_VIEWS = ["publish", "profile", "admin"];
var initialState = {
  view: "home",
  lastFeedView: "home",
  selectedPostId: null,
  auth: { isLoggedIn: false, role: "user" },
  user: CURRENT_USER,
  posts: POSTS,
  comments: COMMENTS,
  drafts: DRAFTS,
  reviews: MY_REVIEWS,
  ratings: MY_RATINGS,
  favorites: [],
  auditLog: AUDIT_LOG,
  notifications: NOTIFICATIONS,
  sensitiveWords: SENSITIVE_WORDS,
  search: { keyword: "", category: "\u5168\u90E8", sort: "hot" },
  toast: { open: false, message: "", severity: "success" },
  demoProgress: [],
  moreOpen: false
};
function resolveNavigateView(state, view) {
  if (AUTH_REQUIRED_VIEWS.includes(view) && !state.auth.isLoggedIn) return "login";
  return view;
}
function pushAudit(log, action, target, note, actorRole) {
  const entry = {
    id: uid("a"),
    at: `${today()} ${nowTime()}`,
    actor: actorRole === "admin" ? `${CURRENT_USER.name}\uFF08\u7BA1\u7406\u5458\uFF09` : CURRENT_USER.name,
    action,
    target,
    note
  };
  return [entry, ...log];
}
function reducer(state, action) {
  switch (action.type) {
    case "NAVIGATE": {
      const next = action.view;
      const isFeed = next === "home" || next === "discover";
      return {
        ...state,
        view: next,
        lastFeedView: isFeed ? next : state.lastFeedView,
        moreOpen: false
      };
    }
    case "OPEN_POST":
      return { ...state, view: "detail", selectedPostId: action.postId, moreOpen: false };
    case "BACK_TO_FEED":
      return { ...state, view: state.lastFeedView, selectedPostId: null };
    case "LOGIN":
      return {
        ...state,
        auth: { isLoggedIn: true, role: action.role || "user" },
        view: action.redirect || state.view,
        toast: { open: true, message: "\u767B\u5F55\u6210\u529F\uFF0C\u6B22\u8FCE\u56DE\u5230\u6280\u80FD\u793E\u533A", severity: "success" }
      };
    case "LOGOUT":
      return {
        ...state,
        auth: { isLoggedIn: false, role: "user" },
        view: "home",
        toast: { open: true, message: "\u5DF2\u9000\u51FA\u767B\u5F55\uFF08\u6F14\u793A\u6001\uFF09", severity: "info" }
      };
    case "SET_ROLE":
      return {
        ...state,
        auth: { ...state.auth, role: action.role },
        toast: {
          open: true,
          message: action.role === "admin" ? "\u5DF2\u5207\u6362\u4E3A\u7BA1\u7406\u5458\u8EAB\u4EFD" : "\u5DF2\u5207\u6362\u4E3A\u666E\u901A\u7528\u6237\u8EAB\u4EFD",
          severity: "info"
        }
      };
    case "TOGGLE_FAVORITE": {
      const has = state.favorites.includes(action.postId);
      const favorites = has ? state.favorites.filter((id) => id !== action.postId) : [action.postId, ...state.favorites];
      const posts = state.posts.map(
        (p) => p.id === action.postId ? { ...p, favs: Math.max(0, p.favs + (has ? -1 : 1)) } : p
      );
      return {
        ...state,
        favorites,
        posts,
        toast: {
          open: true,
          message: has ? "\u5DF2\u53D6\u6D88\u6536\u85CF" : "\u5DF2\u52A0\u5165\u6536\u85CF\uFF0C\u53EF\u5728\u300C\u6211\u7684 - \u6536\u85CF\u300D\u67E5\u770B",
          severity: has ? "info" : "success"
        }
      };
    }
    case "RATE_POST": {
      const prev = state.ratings[action.postId];
      const ratings = { ...state.ratings, [action.postId]: action.value };
      const posts = state.posts.map((p) => {
        if (p.id !== action.postId) return p;
        const count = prev ? p.ratingCount : p.ratingCount + 1;
        const total = p.rating * p.ratingCount - (prev || 0) + action.value;
        return { ...p, ratingCount: count, rating: count ? Number((total / count).toFixed(1)) : 0 };
      });
      return {
        ...state,
        ratings,
        posts,
        toast: { open: true, message: `\u8BC4\u5206\u5DF2\u63D0\u4EA4\uFF1A\u4F60\u7ED9\u4E86 ${action.value} \u661F`, severity: "success" }
      };
    }
    case "ADD_COMMENT": {
      const list = state.comments[action.postId] || [];
      const item = {
        id: uid("c"),
        author: { name: state.user.name, dept: state.user.dept },
        content: action.content,
        at: `${today()} ${nowTime()}`,
        rating: action.rating || 0,
        mine: true
      };
      const reviews = [
        {
          id: uid("r"),
          postId: action.postId,
          postTitle: action.postTitle,
          content: action.content,
          at: item.at,
          rating: action.rating || 0
        },
        ...state.reviews
      ];
      return {
        ...state,
        comments: { ...state.comments, [action.postId]: [item, ...list] },
        reviews,
        toast: { open: true, message: "\u8BC4\u4EF7\u5DF2\u53D1\u5E03", severity: "success" }
      };
    }
    case "PUBLISH_POST": {
      const post = action.post;
      return {
        ...state,
        posts: [post, ...state.posts],
        view: "profile",
        auditLog: pushAudit(state.auditLog, "\u63D0\u4EA4", post.title, "\u7528\u6237\u63D0\u4EA4\u65B0\u5185\u5BB9\uFF0C\u8FDB\u5165\u5F85\u5BA1\u961F\u5217", "user"),
        notifications: [
          {
            id: uid("n"),
            at: `${today()} ${nowTime()}`,
            type: "review",
            title: "\u65B0\u5185\u5BB9\u5F85\u5BA1\u6838",
            desc: `\u300C${post.title}\u300D\u5DF2\u63D0\u4EA4\uFF0C\u7B49\u5F85\u7BA1\u7406\u5458\u5904\u7406\u3002`,
            unread: true
          },
          ...state.notifications
        ],
        toast: { open: true, message: "\u53D1\u5E03\u6210\u529F\uFF0C\u5DF2\u8FDB\u5165\u5F85\u5BA1\u6838\u961F\u5217", severity: "success" }
      };
    }
    case "PUBLISH_BLOCKED":
      return {
        ...state,
        toast: {
          open: true,
          message: `\u63D0\u4EA4\u88AB\u62E6\u622A\uFF1A\u547D\u4E2D\u654F\u611F\u8BCD\u300C${action.words.join("\u3001")}\u300D`,
          severity: "error"
        }
      };
    case "SAVE_DRAFT": {
      const draft = {
        id: uid("d"),
        title: action.title || "\u672A\u547D\u540D\u8349\u7A3F",
        category: action.category || "\u6548\u7387\u5DE5\u5177",
        type: action.postType || "skill",
        updatedAt: today(),
        words: action.words || 0
      };
      return {
        ...state,
        drafts: [draft, ...state.drafts],
        toast: { open: true, message: "\u8349\u7A3F\u5DF2\u4FDD\u5B58\u5230\u300C\u6211\u7684 - \u8349\u7A3F\u300D", severity: "success" }
      };
    }
    case "DELETE_DRAFT":
      return {
        ...state,
        drafts: state.drafts.filter((d) => d.id !== action.draftId),
        toast: { open: true, message: "\u8349\u7A3F\u5DF2\u5220\u9664", severity: "info" }
      };
    case "WITHDRAW_POST": {
      const target = state.posts.find((p) => p.id === action.postId);
      return {
        ...state,
        posts: state.posts.map((p) => p.id === action.postId ? { ...p, status: "removed" } : p),
        auditLog: pushAudit(state.auditLog, "\u64A4\u56DE", target ? target.title : action.postId, "\u4F5C\u8005\u4E3B\u52A8\u64A4\u56DE", "user"),
        toast: { open: true, message: "\u5185\u5BB9\u5DF2\u64A4\u56DE\uFF0C\u524D\u53F0\u4E0D\u518D\u5C55\u793A", severity: "info" }
      };
    }
    case "REPUBLISH_POST": {
      const target = state.posts.find((p) => p.id === action.postId);
      return {
        ...state,
        posts: state.posts.map(
          (p) => p.id === action.postId ? { ...p, status: "pending-review", reviewResult: void 0 } : p
        ),
        auditLog: pushAudit(state.auditLog, "\u91CD\u63D0", target ? target.title : action.postId, "\u4F5C\u8005\u6574\u6539\u540E\u91CD\u65B0\u63D0\u4EA4", "user"),
        toast: { open: true, message: "\u5DF2\u91CD\u65B0\u63D0\u4EA4\u5BA1\u6838", severity: "success" }
      };
    }
    case "MODERATE": {
      const target = state.posts.find((p) => p.id === action.postId);
      const map = {
        approve: { status: "normal", reviewResult: "approved", label: "\u901A\u8FC7", msg: "\u5DF2\u901A\u8FC7\u5BA1\u6838\uFF0C\u5185\u5BB9\u5DF2\u5BF9\u5168\u5458\u53EF\u89C1", severity: "success" },
        reject: { status: "rejected", reviewResult: "rejected", label: "\u62D2\u7EDD", msg: "\u5DF2\u62D2\u7EDD\uFF0C\u4F5C\u8005\u53EF\u4FEE\u6539\u540E\u91CD\u65B0\u63D0\u4EA4", severity: "warning" },
        takedown: { status: "taken-down", reviewResult: "taken-down", label: "\u4E0B\u67B6", msg: "\u5DF2\u4E0B\u67B6\uFF0C\u524D\u53F0\u4E0D\u518D\u5C55\u793A", severity: "error" }
      };
      const cfg = map[action.action];
      if (!cfg || !target) {
        return { ...state, toast: { open: true, message: "\u64CD\u4F5C\u5931\u8D25\uFF1A\u5185\u5BB9\u4E0D\u5B58\u5728", severity: "error" } };
      }
      return {
        ...state,
        posts: state.posts.map(
          (p) => p.id === action.postId ? { ...p, status: cfg.status, reviewResult: cfg.reviewResult, rejectReason: action.reason || p.rejectReason } : p
        ),
        auditLog: pushAudit(state.auditLog, cfg.label, target.title, action.reason || "\u7BA1\u7406\u5458\u5728\u5BA1\u6838\u961F\u5217\u4E2D\u5904\u7406", "admin"),
        toast: { open: true, message: cfg.msg, severity: cfg.severity }
      };
    }
    case "ADD_SENSITIVE_WORD": {
      const word = (action.word || "").trim();
      if (!word) {
        return { ...state, toast: { open: true, message: "\u8BF7\u8F93\u5165\u8981\u65B0\u589E\u7684\u654F\u611F\u8BCD", severity: "error" } };
      }
      if (state.sensitiveWords.includes(word)) {
        return { ...state, toast: { open: true, message: `\u300C${word}\u300D\u5DF2\u5728\u8BCD\u5E93\u4E2D`, severity: "warning" } };
      }
      return {
        ...state,
        sensitiveWords: [...state.sensitiveWords, word],
        auditLog: pushAudit(state.auditLog, "\u8BCD\u5E93\u66F4\u65B0", word, "\u65B0\u589E\u654F\u611F\u8BCD", "admin"),
        toast: { open: true, message: `\u5DF2\u65B0\u589E\u654F\u611F\u8BCD\u300C${word}\u300D`, severity: "success" }
      };
    }
    case "REMOVE_SENSITIVE_WORD":
      return {
        ...state,
        sensitiveWords: state.sensitiveWords.filter((w) => w !== action.word),
        auditLog: pushAudit(state.auditLog, "\u8BCD\u5E93\u66F4\u65B0", action.word, "\u79FB\u9664\u654F\u611F\u8BCD", "admin"),
        toast: { open: true, message: `\u5DF2\u79FB\u9664\u654F\u611F\u8BCD\u300C${action.word}\u300D`, severity: "info" }
      };
    case "READ_NOTIFICATION":
      return {
        ...state,
        notifications: state.notifications.map((n) => n.id === action.id ? { ...n, unread: false } : n)
      };
    case "READ_ALL_NOTIFICATIONS":
      return {
        ...state,
        notifications: state.notifications.map((n) => ({ ...n, unread: false })),
        toast: { open: true, message: "\u5168\u90E8\u901A\u77E5\u5DF2\u6807\u8BB0\u4E3A\u5DF2\u8BFB", severity: "info" }
      };
    case "SET_SEARCH":
      return { ...state, search: { ...state.search, ...action.patch } };
    case "SHOW_TOAST":
      return {
        ...state,
        toast: { open: true, message: action.message, severity: action.severity || "success" }
      };
    case "CLOSE_TOAST":
      return { ...state, toast: { ...state.toast, open: false } };
    case "MARK_DEMO_STEP":
      return {
        ...state,
        demoProgress: state.demoProgress.includes(action.step) ? state.demoProgress : [...state.demoProgress, action.step]
      };
    case "RESET_DEMO":
      return {
        ...state,
        demoProgress: [],
        toast: { open: true, message: "\u6F14\u793A\u8FDB\u5EA6\u5DF2\u91CD\u7F6E", severity: "info" }
      };
    case "SET_MORE_OPEN":
      return { ...state, moreOpen: action.open };
    default:
      return state;
  }
}

// src/state/selectors.js
function detectSensitiveWords(text, words) {
  const content = String(text || "");
  return words.filter((w) => content.includes(w));
}
function visiblePosts(state) {
  return state.posts.filter((p) => {
    if (p.status === "normal") return true;
    if (p.status === "pending-review" && state.auth.isLoggedIn && p.author.name === state.user.name) {
      return true;
    }
    return false;
  });
}
function selectDiscoverResults(state) {
  const { keyword, category, sort } = state.search;
  const kw = keyword.trim().toLowerCase();
  let list = visiblePosts(state);
  if (category !== "\u5168\u90E8") {
    list = list.filter((p) => p.category === category);
  }
  if (kw) {
    list = list.filter((p) => {
      const haystack = [p.title, p.summary, p.category, p.author.name, p.author.dept, ...p.tags || []].join(" ").toLowerCase();
      return haystack.includes(kw);
    });
  }
  const sorted = [...list];
  if (sort === "hot") sorted.sort((a, b) => b.reads - a.reads);
  if (sort === "new") sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (sort === "rating") sorted.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
  return sorted;
}

// src/state/AppContext.jsx
import { jsx } from "react/jsx-runtime";
var AppContext = createContext(null);
function AppProvider({ children, initialOverrides }) {
  const [state, dispatch] = useReducer(
    reducer,
    initialOverrides ? { ...initialState, ...initialOverrides } : initialState
  );
  const showToast = useCallback((message, severity = "success") => {
    dispatch({ type: "SHOW_TOAST", message, severity });
  }, []);
  const navigate = useCallback(
    (view) => {
      if (resolveNavigateView(state, view) !== view) {
        dispatch({ type: "NAVIGATE", view: "login" });
        dispatch({ type: "SHOW_TOAST", message: "\u8BE5\u529F\u80FD\u9700\u8981\u5148\u767B\u5F55\u516C\u53F8\u8D26\u53F7", severity: "warning" });
        return;
      }
      dispatch({ type: "NAVIGATE", view });
    },
    [state.auth.isLoggedIn]
  );
  const openPost = useCallback((postId) => dispatch({ type: "OPEN_POST", postId }), []);
  const backToFeed = useCallback(() => dispatch({ type: "BACK_TO_FEED" }), []);
  const login = useCallback((role = "user", redirect = "home") => dispatch({ type: "LOGIN", role, redirect }), []);
  const logout = useCallback(() => dispatch({ type: "LOGOUT" }), []);
  const setRole = useCallback((role) => dispatch({ type: "SET_ROLE", role }), []);
  const requireLogin = useCallback(
    (actionName) => {
      if (state.auth.isLoggedIn) return true;
      dispatch({ type: "SHOW_TOAST", message: `${actionName}\u9700\u8981\u5148\u767B\u5F55\u516C\u53F8\u8D26\u53F7`, severity: "warning" });
      dispatch({ type: "NAVIGATE", view: "login" });
      return false;
    },
    [state.auth.isLoggedIn]
  );
  const toggleFavorite = useCallback(
    (postId) => {
      if (!requireLogin("\u6536\u85CF")) return;
      dispatch({ type: "TOGGLE_FAVORITE", postId });
    },
    [requireLogin]
  );
  const ratePost = useCallback(
    (postId, value2) => {
      if (!requireLogin("\u8BC4\u5206")) return;
      dispatch({ type: "RATE_POST", postId, value: value2 });
    },
    [requireLogin]
  );
  const addComment = useCallback(
    (postId, postTitle, content, rating) => {
      if (!requireLogin("\u8BC4\u4EF7")) return;
      dispatch({ type: "ADD_COMMENT", postId, postTitle, content, rating });
    },
    [requireLogin]
  );
  const value = useMemo(
    () => ({
      state,
      dispatch,
      navigate,
      openPost,
      backToFeed,
      login,
      logout,
      setRole,
      showToast,
      requireLogin,
      toggleFavorite,
      ratePost,
      addComment
    }),
    [state, navigate, openPost, backToFeed, login, logout, setRole, showToast, requireLogin, toggleFavorite, ratePost, addComment]
  );
  return /* @__PURE__ */ jsx(AppContext.Provider, { value, children });
}
function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp \u5FC5\u987B\u5728 AppProvider \u5185\u90E8\u4F7F\u7528");
  return ctx;
}

// src/components/AmbientBackground.jsx
import React2 from "react";

// src/theme/ambient.js
var TONE = {
  cyan: "94,199,217",
  cyanSoft: "122,174,192",
  gold: "240,194,138"
};
function radial(tone, opacity) {
  const rgb = TONE[tone] || TONE.cyan;
  return `radial-gradient(circle, rgba(${rgb},${opacity}) 0%, rgba(${rgb},0) 70%)`;
}
var AMBIENT_PRESETS = {
  home: [
    { top: "-16%", left: "-10%", size: 640, tone: "cyan", opacity: 0.3 },
    { top: "22%", left: "68%", size: 540, tone: "gold", opacity: 0.22 },
    { top: "72%", left: "4%", size: 500, tone: "cyanSoft", opacity: 0.26 }
  ],
  discover: [
    { top: "-12%", left: "58%", size: 600, tone: "cyan", opacity: 0.28 },
    { top: "40%", left: "-14%", size: 520, tone: "cyanSoft", opacity: 0.24 },
    { top: "82%", left: "62%", size: 460, tone: "gold", opacity: 0.2 }
  ],
  detail: [
    { top: "-18%", left: "30%", size: 660, tone: "cyan", opacity: 0.26 },
    { top: "58%", left: "-16%", size: 520, tone: "gold", opacity: 0.2 }
  ],
  publish: [
    { top: "-14%", left: "-6%", size: 560, tone: "gold", opacity: 0.24 },
    { top: "30%", left: "74%", size: 580, tone: "cyan", opacity: 0.28 },
    { top: "86%", left: "18%", size: 420, tone: "cyanSoft", opacity: 0.22 }
  ],
  profile: [
    { top: "-10%", left: "64%", size: 580, tone: "gold", opacity: 0.24 },
    { top: "36%", left: "-12%", size: 540, tone: "cyan", opacity: 0.28 }
  ],
  admin: [
    { top: "-16%", left: "10%", size: 600, tone: "cyanSoft", opacity: 0.3 },
    { top: "46%", left: "76%", size: 500, tone: "cyan", opacity: 0.24 },
    { top: "88%", left: "-8%", size: 440, tone: "gold", opacity: 0.18 }
  ],
  status: [
    { top: "-12%", left: "-8%", size: 520, tone: "cyan", opacity: 0.26 },
    { top: "24%", left: "80%", size: 520, tone: "gold", opacity: 0.24 },
    { top: "76%", left: "34%", size: 560, tone: "cyanSoft", opacity: 0.22 }
  ],
  login: [
    { top: "-20%", left: "20%", size: 720, tone: "cyan", opacity: 0.32 },
    { top: "52%", left: "66%", size: 520, tone: "gold", opacity: 0.26 },
    { top: "70%", left: "-16%", size: 480, tone: "cyanSoft", opacity: 0.24 }
  ],
  demo: [
    { top: "-14%", left: "46%", size: 620, tone: "gold", opacity: 0.26 },
    { top: "34%", left: "-16%", size: 560, tone: "cyan", opacity: 0.3 },
    { top: "80%", left: "70%", size: 440, tone: "cyanSoft", opacity: 0.22 }
  ]
};

// src/components/AmbientBackground.jsx
import { jsx as jsx2 } from "react/jsx-runtime";
function AmbientBackground({ variant = "home" }) {
  const blobs = AMBIENT_PRESETS[variant] || AMBIENT_PRESETS.home;
  return /* @__PURE__ */ jsx2("div", { className: "pointer-events-none fixed inset-0 overflow-hidden", "aria-hidden": "true", children: blobs.map((b, i) => /* @__PURE__ */ jsx2(
    "div",
    {
      className: "breath absolute rounded-full",
      style: {
        top: b.top,
        left: b.left,
        width: b.size,
        height: b.size,
        backgroundImage: radial(b.tone, b.opacity),
        animationDelay: `${i * 1.8}s`
      }
    },
    `${variant}-${i}`
  )) });
}

// src/components/TopNav.jsx
import React5 from "react";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import Badge from "@mui/material/Badge";

// src/components/StatusChip.jsx
import React3 from "react";
import { jsx as jsx3 } from "react/jsx-runtime";
var TONE_STYLE = {
  cyan: { background: "rgba(122,174,192,0.18)", color: "#2F6274", border: "1px solid rgba(122,174,192,0.45)" },
  gold: { background: "rgba(240,194,138,0.24)", color: "#8A5F22", border: "1px solid rgba(240,194,138,0.55)" },
  warning: { background: "rgba(214,162,74,0.18)", color: "#8A6013", border: "1px solid rgba(214,162,74,0.45)" },
  danger: { background: "rgba(210,112,95,0.16)", color: "#96382A", border: "1px solid rgba(210,112,95,0.42)" },
  success: { background: "rgba(95,169,140,0.18)", color: "#2E6B54", border: "1px solid rgba(95,169,140,0.45)" },
  muted: { background: "rgba(61,110,127,0.12)", color: "#3D6E7F", border: "1px solid rgba(61,110,127,0.28)" }
};
function Tag({ tone = "cyan", children, size = "sm", className = "" }) {
  const style = TONE_STYLE[tone] || TONE_STYLE.cyan;
  const sizeCls = size === "xs" ? "text-[11px] px-2 py-[2px]" : "text-xs px-2.5 py-[3px]";
  return /* @__PURE__ */ jsx3(
    "span",
    {
      className: `inline-flex items-center gap-1 rounded-full font-medium leading-5 ${sizeCls} ${className}`,
      style,
      children
    }
  );
}
function StatusChip({ status = "normal", hot = false, size = "sm" }) {
  if (hot && status === "normal") {
    return /* @__PURE__ */ jsx3(Tag, { tone: "gold", size, children: "\u{1F525} \u70ED\u95E8" });
  }
  const meta = STATUS_META[status] || STATUS_META.normal;
  return /* @__PURE__ */ jsx3(Tag, { tone: meta.tone, size, children: meta.label });
}

// src/components/Icons.jsx
import React4 from "react";
import { jsx as jsx4, jsxs } from "react/jsx-runtime";
function Svg({ children, size = 20, strokeWidth = 1.7, ...rest }) {
  return /* @__PURE__ */ jsx4(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      ...rest,
      children
    }
  );
}
var IconHome = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M3 10.5 12 3l9 7.5" }),
  /* @__PURE__ */ jsx4("path", { d: "M5.5 9.5V20a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9.5" })
] });
var IconSearch = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("circle", { cx: "11", cy: "11", r: "7" }),
  /* @__PURE__ */ jsx4("path", { d: "m20 20-3.6-3.6" })
] });
var IconPlus = (p) => /* @__PURE__ */ jsx4(Svg, { ...p, children: /* @__PURE__ */ jsx4("path", { d: "M12 5v14M5 12h14" }) });
var IconUser = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("circle", { cx: "12", cy: "8", r: "4" }),
  /* @__PURE__ */ jsx4("path", { d: "M4.5 20c1.4-3.5 4.2-5.2 7.5-5.2S18.1 16.5 19.5 20" })
] });
var IconShield = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M12 3 5 6v6c0 4.2 2.9 7.6 7 9 4.1-1.4 7-4.8 7-9V6l-7-3Z" }),
  /* @__PURE__ */ jsx4("path", { d: "m9 12 2 2 4-4" })
] });
var IconStar = ({ filled = false, ...p }) => /* @__PURE__ */ jsx4(Svg, { ...p, fill: filled ? "currentColor" : "none", children: /* @__PURE__ */ jsx4("path", { d: "m12 3.6 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.8l5.9-.9L12 3.6Z" }) });
var IconBookmark = ({ filled = false, ...p }) => /* @__PURE__ */ jsx4(Svg, { ...p, fill: filled ? "currentColor" : "none", children: /* @__PURE__ */ jsx4("path", { d: "M6.5 4h11a1 1 0 0 1 1 1v15l-6.5-3.6L5.5 20V5a1 1 0 0 1 1-1Z" }) });
var IconEye = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z" }),
  /* @__PURE__ */ jsx4("circle", { cx: "12", cy: "12", r: "2.8" })
] });
var IconComment = (p) => /* @__PURE__ */ jsx4(Svg, { ...p, children: /* @__PURE__ */ jsx4("path", { d: "M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9Z" }) });
var IconArrowLeft = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M19 12H5" }),
  /* @__PURE__ */ jsx4("path", { d: "m11 6-6 6 6 6" })
] });
var IconArrowRight = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M5 12h14" }),
  /* @__PURE__ */ jsx4("path", { d: "m13 6 6 6-6 6" })
] });
var IconCheck = (p) => /* @__PURE__ */ jsx4(Svg, { ...p, children: /* @__PURE__ */ jsx4("path", { d: "m4.5 12.5 5 5 10-11" }) });
var IconClose = (p) => /* @__PURE__ */ jsx4(Svg, { ...p, children: /* @__PURE__ */ jsx4("path", { d: "M6 6l12 12M18 6 6 18" }) });
var IconDownload = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M12 3.5v11" }),
  /* @__PURE__ */ jsx4("path", { d: "m7.5 10.5 4.5 4.5 4.5-4.5" }),
  /* @__PURE__ */ jsx4("path", { d: "M4.5 19.5h15" })
] });
var IconLink = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1.4 1.4" }),
  /* @__PURE__ */ jsx4("path", { d: "M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 1 0 5.7 5.7l1.4-1.4" })
] });
var IconBook = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14H6.5A2.5 2.5 0 0 0 4 19.5v-14Z" }),
  /* @__PURE__ */ jsx4("path", { d: "M4 19.5A2.5 2.5 0 0 1 6.5 17H19v4H6.5A2.5 2.5 0 0 1 4 19.5Z" })
] });
var IconLogin = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M14 3.5h4a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-4" }),
  /* @__PURE__ */ jsx4("path", { d: "M10 16.5 14.5 12 10 7.5" }),
  /* @__PURE__ */ jsx4("path", { d: "M14.5 12H4" })
] });
var IconLogout = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M10 3.5H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h4" }),
  /* @__PURE__ */ jsx4("path", { d: "m16 16.5 4.5-4.5L16 7.5" }),
  /* @__PURE__ */ jsx4("path", { d: "M20.5 12H10" })
] });
var IconBell = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" }),
  /* @__PURE__ */ jsx4("path", { d: "M10 18.5a2 2 0 0 0 4 0" })
] });
var IconList = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M8 6.5h12M8 12h12M8 17.5h12" }),
  /* @__PURE__ */ jsx4("circle", { cx: "4.2", cy: "6.5", r: "1.2", fill: "currentColor", stroke: "none" }),
  /* @__PURE__ */ jsx4("circle", { cx: "4.2", cy: "12", r: "1.2", fill: "currentColor", stroke: "none" }),
  /* @__PURE__ */ jsx4("circle", { cx: "4.2", cy: "17.5", r: "1.2", fill: "currentColor", stroke: "none" })
] });
var IconDots = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("circle", { cx: "5", cy: "12", r: "1.6", fill: "currentColor", stroke: "none" }),
  /* @__PURE__ */ jsx4("circle", { cx: "12", cy: "12", r: "1.6", fill: "currentColor", stroke: "none" }),
  /* @__PURE__ */ jsx4("circle", { cx: "19", cy: "12", r: "1.6", fill: "currentColor", stroke: "none" })
] });
var IconSpark = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9 12 3.5Z" }),
  /* @__PURE__ */ jsx4("path", { d: "M18.5 16.5 19.2 18.6 21.3 19.3 19.2 20 18.5 22.1 17.8 20 15.7 19.3 17.8 18.6 18.5 16.5Z" })
] });
var IconFilter = (p) => /* @__PURE__ */ jsx4(Svg, { ...p, children: /* @__PURE__ */ jsx4("path", { d: "M4 6h16M7 12h10M10 18h4" }) });
var IconInbox = (p) => /* @__PURE__ */ jsxs(Svg, { ...p, children: [
  /* @__PURE__ */ jsx4("path", { d: "M4 13.5 6.2 5.6A2 2 0 0 1 8.1 4h7.8a2 2 0 0 1 1.9 1.6L20 13.5" }),
  /* @__PURE__ */ jsx4("path", { d: "M4 13.5h4.5l1 2.5h5l1-2.5H20v4.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.5Z" })
] });

// src/components/TopNav.jsx
import { Fragment, jsx as jsx5, jsxs as jsxs2 } from "react/jsx-runtime";
var NAV_ITEMS = [
  { view: "home", label: "\u9996\u9875", Icon: IconHome },
  { view: "discover", label: "\u53D1\u73B0", Icon: IconSearch },
  { view: "publish", label: "\u53D1\u5E03", Icon: IconPlus },
  { view: "profile", label: "\u6211\u7684", Icon: IconUser },
  { view: "admin", label: "\u7BA1\u7406\u53F0", Icon: IconShield }
];
function TopNav() {
  const { state, navigate, logout } = useApp();
  const { view, auth } = state;
  const unread = state.notifications.filter((n) => n.unread).length;
  const isActive = (item) => view === item.view || item.view === "discover" && view === "detail";
  return /* @__PURE__ */ jsx5("header", { className: "sticky top-0 z-30 px-3 pt-3 sm:px-5 sm:pt-4", children: /* @__PURE__ */ jsxs2("div", { className: "glass mx-auto flex max-w-shell items-center gap-3 rounded-m24 px-3 py-2.5 sm:px-5", children: [
    /* @__PURE__ */ jsxs2(
      "button",
      {
        type: "button",
        onClick: () => navigate("home"),
        className: "flex shrink-0 cursor-pointer items-center gap-2.5 border-0 bg-transparent p-0",
        children: [
          /* @__PURE__ */ jsx5(
            "span",
            {
              className: "flex h-9 w-9 items-center justify-center rounded-m12 text-base font-bold text-white",
              style: { background: "linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)" },
              children: "\u4EAB"
            }
          ),
          /* @__PURE__ */ jsxs2("span", { className: "hidden flex-col items-start leading-tight sm:flex", children: [
            /* @__PURE__ */ jsx5("span", { className: "ink text-[15px] font-bold", children: "Skill \u5185\u4EAB" }),
            /* @__PURE__ */ jsx5("span", { className: "sub text-[11px]", children: "\u5185\u90E8\u6280\u80FD\u793E\u533A \xB7 \u6F14\u793A\u539F\u578B" })
          ] })
        ]
      }
    ),
    /* @__PURE__ */ jsx5("nav", { className: "ml-2 hidden flex-1 items-center gap-1 lg:flex", children: NAV_ITEMS.map((item) => {
      const active = isActive(item);
      return /* @__PURE__ */ jsxs2(
        "button",
        {
          type: "button",
          onClick: () => navigate(item.view),
          className: "flex cursor-pointer items-center gap-1.5 rounded-full border-0 px-3 py-2 text-[13px] font-medium transition-all",
          style: {
            background: active ? "rgba(122,174,192,0.20)" : "transparent",
            color: active ? "#2F6274" : "#3D6E7F",
            boxShadow: active ? "inset 0 0 0 1px rgba(122,174,192,0.45)" : "none"
          },
          children: [
            /* @__PURE__ */ jsx5(item.Icon, { size: 16 }),
            item.label
          ]
        },
        item.view
      );
    }) }),
    /* @__PURE__ */ jsx5("div", { className: "flex flex-1 items-center justify-end gap-2 lg:flex-none", children: auth.isLoggedIn ? /* @__PURE__ */ jsxs2(Fragment, { children: [
      /* @__PURE__ */ jsx5(Tag, { tone: auth.role === "admin" ? "gold" : "cyan", size: "xs", children: auth.role === "admin" ? "\u7BA1\u7406\u5458" : "\u666E\u901A\u7528\u6237" }),
      /* @__PURE__ */ jsx5(Tooltip, { title: "\u901A\u77E5\uFF08\u6F14\u793A\uFF09", children: /* @__PURE__ */ jsx5(
        IconButton,
        {
          size: "small",
          onClick: () => navigate("admin"),
          sx: { color: "#3D6E7F" },
          children: /* @__PURE__ */ jsx5(Badge, { badgeContent: unread, color: "secondary", max: 9, children: /* @__PURE__ */ jsx5(IconBell, { size: 19 }) })
        }
      ) }),
      /* @__PURE__ */ jsx5(Tooltip, { title: "\u9000\u51FA\u767B\u5F55", children: /* @__PURE__ */ jsx5(IconButton, { size: "small", onClick: logout, sx: { color: "#3D6E7F" }, children: /* @__PURE__ */ jsx5(IconLogout, { size: 19 }) }) })
    ] }) : /* @__PURE__ */ jsx5(
      Button,
      {
        size: "small",
        variant: "contained",
        color: "primary",
        startIcon: /* @__PURE__ */ jsx5(IconLogin, { size: 16 }),
        onClick: () => navigate("login"),
        children: "\u767B\u5F55"
      }
    ) })
  ] }) });
}

// src/components/BottomNav.jsx
import React6 from "react";
import { jsx as jsx6, jsxs as jsxs3 } from "react/jsx-runtime";
var TABS = [
  { view: "home", label: "\u9996\u9875", Icon: IconHome },
  { view: "discover", label: "\u53D1\u73B0", Icon: IconSearch },
  { view: "publish", label: "\u53D1\u5E03", Icon: IconPlus, primary: true },
  { view: "profile", label: "\u6211\u7684", Icon: IconUser },
  { view: "__more", label: "\u66F4\u591A", Icon: IconDots }
];
function BottomNav() {
  const { state, navigate, dispatch } = useApp();
  const { view } = state;
  const handleClick = (tab) => {
    if (tab.view === "__more") {
      dispatch({ type: "SET_MORE_OPEN", open: true });
      return;
    }
    navigate(tab.view);
  };
  const isActive = (tab) => view === tab.view || tab.view === "discover" && view === "detail";
  return /* @__PURE__ */ jsx6("nav", { className: "fixed inset-x-0 bottom-0 z-30 px-3 pb-3 lg:hidden", children: /* @__PURE__ */ jsx6("div", { className: "glass-deep mx-auto flex max-w-md items-center justify-between rounded-m32 px-2 py-2", children: TABS.map((tab) => {
    const active = isActive(tab);
    if (tab.primary) {
      return /* @__PURE__ */ jsx6(
        "button",
        {
          type: "button",
          onClick: () => handleClick(tab),
          className: "flex cursor-pointer flex-col items-center gap-1 border-0 bg-transparent px-2",
          children: /* @__PURE__ */ jsx6(
            "span",
            {
              className: "flex h-11 w-11 items-center justify-center rounded-full text-white",
              style: {
                background: "linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)",
                boxShadow: "0 8px 20px rgba(94,199,217,0.36)"
              },
              children: /* @__PURE__ */ jsx6(tab.Icon, { size: 22 })
            }
          )
        },
        tab.view
      );
    }
    return /* @__PURE__ */ jsxs3(
      "button",
      {
        type: "button",
        onClick: () => handleClick(tab),
        className: "flex flex-1 cursor-pointer flex-col items-center gap-1 border-0 bg-transparent px-1 py-1",
        style: { color: active ? "#2F6274" : "#3D6E7F" },
        children: [
          /* @__PURE__ */ jsx6(tab.Icon, { size: 20 }),
          /* @__PURE__ */ jsx6("span", { className: "text-[11px]", style: { fontWeight: active ? 700 : 500 }, children: tab.label }),
          /* @__PURE__ */ jsx6(
            "span",
            {
              className: "h-[3px] w-4 rounded-full",
              style: { background: active ? "#7AAEC0" : "transparent" }
            }
          )
        ]
      },
      tab.view
    );
  }) }) });
}

// src/components/MoreSheet.jsx
import React7 from "react";
import Dialog from "@mui/material/Dialog";
import DialogTitle from "@mui/material/DialogTitle";
import DialogContent from "@mui/material/DialogContent";
import { jsx as jsx7, jsxs as jsxs4 } from "react/jsx-runtime";
var EXTRA_ITEMS = [
  { view: "admin", label: "\u7BA1\u7406\u540E\u53F0", desc: "\u5BA1\u6838\u961F\u5217 / \u654F\u611F\u8BCD / \u5BA1\u8BA1\u65E5\u5FD7 / \u901A\u77E5", Icon: IconShield }
];
function MoreSheet() {
  const { state, dispatch, navigate, logout } = useApp();
  const close = () => dispatch({ type: "SET_MORE_OPEN", open: false });
  return /* @__PURE__ */ jsxs4(Dialog, { open: state.moreOpen, onClose: close, fullWidth: true, maxWidth: "xs", children: [
    /* @__PURE__ */ jsx7(DialogTitle, { sx: { fontWeight: 700, pb: 1 }, children: "\u66F4\u591A\u5165\u53E3" }),
    /* @__PURE__ */ jsx7(DialogContent, { sx: { pb: 3 }, children: /* @__PURE__ */ jsxs4("div", { className: "flex flex-col gap-2.5", children: [
      EXTRA_ITEMS.map((item) => /* @__PURE__ */ jsxs4(
        "button",
        {
          type: "button",
          onClick: () => navigate(item.view),
          className: "glass-thin flex cursor-pointer items-center gap-3 rounded-m16 border-0 px-3.5 py-3 text-left",
          children: [
            /* @__PURE__ */ jsx7(
              "span",
              {
                className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-m12",
                style: { background: "rgba(122,174,192,0.18)", color: "#2F6274" },
                children: /* @__PURE__ */ jsx7(item.Icon, { size: 20 })
              }
            ),
            /* @__PURE__ */ jsxs4("span", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx7("span", { className: "ink block text-sm font-semibold", children: item.label }),
              /* @__PURE__ */ jsx7("span", { className: "sub block text-[12px] leading-5", children: item.desc })
            ] }),
            /* @__PURE__ */ jsx7(IconArrowRight, { size: 18 })
          ]
        },
        item.view
      )),
      /* @__PURE__ */ jsxs4(
        "button",
        {
          type: "button",
          onClick: () => {
            close();
            if (state.auth.isLoggedIn) logout();
            else navigate("login");
          },
          className: "glass-thin flex cursor-pointer items-center gap-3 rounded-m16 border-0 px-3.5 py-3 text-left",
          children: [
            /* @__PURE__ */ jsx7(
              "span",
              {
                className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-m12",
                style: { background: "rgba(240,194,138,0.22)", color: "#8A5F22" },
                children: state.auth.isLoggedIn ? /* @__PURE__ */ jsx7(IconLogout, { size: 20 }) : /* @__PURE__ */ jsx7(IconLogin, { size: 20 })
              }
            ),
            /* @__PURE__ */ jsxs4("span", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx7("span", { className: "ink block text-sm font-semibold", children: state.auth.isLoggedIn ? "\u9000\u51FA\u767B\u5F55" : "\u4F7F\u7528\u516C\u53F8\u8D26\u53F7\u767B\u5F55" }),
              /* @__PURE__ */ jsx7("span", { className: "sub block text-[12px] leading-5", children: state.auth.isLoggedIn ? `\u5F53\u524D\u8EAB\u4EFD\uFF1A${state.user.name} \xB7 ${state.auth.role === "admin" ? "\u7BA1\u7406\u5458" : "\u666E\u901A\u7528\u6237"}` : "\u6F14\u793A\u6001\uFF0C\u70B9\u51FB\u5373\u53EF\u5207\u6362\u4E3A\u5DF2\u767B\u5F55" })
            ] }),
            /* @__PURE__ */ jsx7(IconArrowRight, { size: 18 })
          ]
        }
      )
    ] }) })
  ] });
}

// src/components/ToastHost.jsx
import React8 from "react";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import { jsx as jsx8 } from "react/jsx-runtime";
function ToastHost() {
  const { state, dispatch } = useApp();
  const { open, message, severity } = state.toast;
  return /* @__PURE__ */ jsx8(
    Snackbar,
    {
      open,
      autoHideDuration: 2600,
      onClose: () => dispatch({ type: "CLOSE_TOAST" }),
      anchorOrigin: { vertical: "top", horizontal: "center" },
      children: /* @__PURE__ */ jsx8(
        Alert,
        {
          severity,
          variant: "filled",
          onClose: () => dispatch({ type: "CLOSE_TOAST" }),
          sx: {
            borderRadius: "16px",
            boxShadow: "0 10px 28px rgba(0,0,0,0.18)",
            fontWeight: 600,
            alignItems: "center"
          },
          children: message
        }
      )
    }
  );
}

// src/pages/HomePage.jsx
import React14 from "react";
import Button2 from "@mui/material/Button";

// src/components/GlassPanel.jsx
import React9 from "react";
import { jsx as jsx9 } from "react/jsx-runtime";
var LEVEL_CLASS = {
  thin: "glass-thin",
  base: "glass",
  deep: "glass-deep"
};
function GlassPanel({
  children,
  level = "base",
  radius = 24,
  hover = false,
  className = "",
  style,
  ...rest
}) {
  const cls = [
    LEVEL_CLASS[level] || LEVEL_CLASS.base,
    hover ? "glass-hover cursor-pointer" : "",
    className
  ].filter(Boolean).join(" ");
  return /* @__PURE__ */ jsx9("div", { className: cls, style: { borderRadius: radius, ...style }, ...rest, children });
}

// src/components/SectionTitle.jsx
import React10 from "react";
import { jsx as jsx10, jsxs as jsxs5 } from "react/jsx-runtime";
function SectionTitle({ title, desc, extra, icon }) {
  return /* @__PURE__ */ jsxs5("div", { className: "mb-4 flex flex-wrap items-end justify-between gap-3", children: [
    /* @__PURE__ */ jsxs5("div", { children: [
      /* @__PURE__ */ jsxs5("h2", { className: "ink m-0 flex items-center gap-2 text-lg font-bold sm:text-xl", children: [
        icon ? /* @__PURE__ */ jsx10("span", { className: "text-mood-cyan", children: icon }) : null,
        title
      ] }),
      desc ? /* @__PURE__ */ jsx10("p", { className: "sub m-0 mt-1.5 text-sm leading-6", children: desc }) : null
    ] }),
    extra ? /* @__PURE__ */ jsx10("div", { className: "shrink-0", children: extra }) : null
  ] });
}

// src/components/PostCard.jsx
import React11 from "react";
import { jsx as jsx11, jsxs as jsxs6 } from "react/jsx-runtime";
function Avatar({ name }) {
  return /* @__PURE__ */ jsx11(
    "div",
    {
      className: "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white",
      style: { background: "linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)" },
      children: name.slice(0, 1)
    }
  );
}
function PostCard({
  post,
  onOpen,
  commentCount = 0,
  favorited = false,
  ownerNote = "",
  compact = false
}) {
  const meta = CATEGORY_META[post.category] || { icon: "\u{1F4E6}" };
  return /* @__PURE__ */ jsxs6(
    GlassPanel,
    {
      radius: 24,
      hover: true,
      className: `flex h-full flex-col ${compact ? "p-4" : "p-5"}`,
      onClick: () => onOpen && onOpen(post.id),
      role: "button",
      tabIndex: 0,
      onKeyDown: (e) => {
        if ((e.key === "Enter" || e.key === " ") && onOpen) {
          e.preventDefault();
          onOpen(post.id);
        }
      },
      children: [
        /* @__PURE__ */ jsxs6("div", { className: "mb-2.5 flex flex-wrap items-center gap-1.5", children: [
          /* @__PURE__ */ jsxs6(Tag, { tone: "cyan", size: "xs", children: [
            meta.icon,
            " ",
            post.category
          ] }),
          /* @__PURE__ */ jsx11(Tag, { tone: "muted", size: "xs", children: post.type === "skill" ? "\u6280\u80FD" : "\u7ECF\u9A8C" }),
          /* @__PURE__ */ jsx11(StatusChip, { status: post.status, hot: post.hot, size: "xs" }),
          favorited ? /* @__PURE__ */ jsx11(Tag, { tone: "gold", size: "xs", children: "\u5DF2\u6536\u85CF" }) : null
        ] }),
        /* @__PURE__ */ jsx11("h3", { className: "ink m-0 text-base font-bold leading-6 sm:text-[17px]", children: post.title }),
        /* @__PURE__ */ jsx11("p", { className: "sub mt-2 mb-0 line-clamp-2 text-sm leading-6", children: post.summary }),
        ownerNote ? /* @__PURE__ */ jsx11(
          "p",
          {
            className: "mt-2.5 mb-0 rounded-m12 px-3 py-2 text-xs leading-5",
            style: { background: "rgba(240,194,138,0.18)", color: "#8A5F22" },
            children: ownerNote
          }
        ) : null,
        /* @__PURE__ */ jsxs6("div", { className: "mt-4 flex items-center gap-2.5", children: [
          /* @__PURE__ */ jsx11(Avatar, { name: post.author.name }),
          /* @__PURE__ */ jsxs6("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsx11("p", { className: "ink m-0 truncate text-[13px] font-medium", children: post.author.name }),
            /* @__PURE__ */ jsxs6("p", { className: "sub m-0 truncate text-[11px]", children: [
              post.author.dept,
              " \xB7 ",
              shortDate(post.createdAt)
            ] })
          ] })
        ] }),
        /* @__PURE__ */ jsxs6(
          "div",
          {
            className: "mt-4 flex items-center gap-4 border-0 border-t border-solid pt-3 text-[12px]",
            style: { borderColor: "rgba(122,174,192,0.24)", color: "#3D6E7F" },
            children: [
              /* @__PURE__ */ jsxs6("span", { className: "flex items-center gap-1", children: [
                /* @__PURE__ */ jsx11(IconEye, { size: 14 }),
                " ",
                formatCount(post.reads)
              ] }),
              /* @__PURE__ */ jsxs6("span", { className: "flex items-center gap-1", children: [
                /* @__PURE__ */ jsx11(IconBookmark, { size: 14 }),
                " ",
                formatCount(post.favs)
              ] }),
              /* @__PURE__ */ jsxs6("span", { className: "flex items-center gap-1", style: { color: "#B08337" }, children: [
                /* @__PURE__ */ jsx11(IconStar, { size: 14, filled: true }),
                " ",
                formatRating(post.rating),
                /* @__PURE__ */ jsxs6("span", { className: "sub", children: [
                  "(",
                  post.ratingCount,
                  ")"
                ] })
              ] }),
              /* @__PURE__ */ jsxs6("span", { className: "flex items-center gap-1", children: [
                /* @__PURE__ */ jsx11(IconComment, { size: 14 }),
                " ",
                commentCount
              ] })
            ]
          }
        )
      ]
    }
  );
}

// src/components/HomeSidebar.jsx
import React12 from "react";
import { jsx as jsx12, jsxs as jsxs7 } from "react/jsx-runtime";
function CardHead({ icon, title, desc, extra }) {
  return /* @__PURE__ */ jsxs7("div", { className: "mb-3.5 flex items-start justify-between gap-2", children: [
    /* @__PURE__ */ jsxs7("div", { className: "min-w-0", children: [
      /* @__PURE__ */ jsxs7("h3", { className: "ink m-0 flex items-center gap-1.5 text-[15px] font-bold", children: [
        icon ? /* @__PURE__ */ jsx12("span", { className: "text-mood-cyan", children: icon }) : null,
        title
      ] }),
      desc ? /* @__PURE__ */ jsx12("p", { className: "sub m-0 mt-1.5 text-[11.5px] leading-5", children: desc }) : null
    ] }),
    extra ? /* @__PURE__ */ jsx12("div", { className: "shrink-0", children: extra }) : null
  ] });
}
var rankStyle = (rank) => rank <= 3 ? { background: "linear-gradient(135deg,#F0C28A 0%,#F5D6AC 100%)", color: "#7A4E12" } : { background: "rgba(122,174,192,0.18)", color: "#2F6274" };
function Row({ onClick, ariaLabel, children }) {
  return /* @__PURE__ */ jsx12(
    "button",
    {
      type: "button",
      onClick,
      "aria-label": ariaLabel,
      className: "flex w-full cursor-pointer items-center gap-2.5 rounded-m12 border-0 bg-transparent px-2.5 py-2 text-left transition-colors duration-200 hover:bg-white/70",
      style: { fontFamily: "inherit" },
      children
    }
  );
}
function HomeSidebar() {
  const { dispatch, navigate, openPost } = useApp();
  const openEntry = (entry) => {
    if (entry.postId) {
      openPost(entry.postId);
      return;
    }
    dispatch({ type: "SET_SEARCH", patch: { category: entry.category, keyword: "" } });
    navigate("discover");
  };
  return /* @__PURE__ */ jsxs7("div", { className: "flex flex-col gap-5", children: [
    /* @__PURE__ */ jsxs7(GlassPanel, { radius: 24, className: "p-5", children: [
      /* @__PURE__ */ jsx12(
        CardHead,
        {
          icon: /* @__PURE__ */ jsx12(IconSpark, { size: 18 }),
          title: "\u4ECA\u65E5 Skill Top 10",
          desc: "\u6BCF\u65E5\u66F4\u65B0 \xB7 \u7EFC\u5408\u6536\u85CF / \u4E0B\u8F7D / \u590D\u7528 / \u66F4\u65B0\u6D3B\u8DC3\u5EA6",
          extra: /* @__PURE__ */ jsx12(Tag, { tone: "gold", size: "xs", children: "\u{1F525} \u70ED\u699C" })
        }
      ),
      /* @__PURE__ */ jsx12("div", { className: "flex flex-col gap-0.5", children: HOME_TOP10.map((item) => /* @__PURE__ */ jsxs7(
        Row,
        {
          ariaLabel: `\u7B2C ${item.rank} \u540D ${item.name}`,
          onClick: () => openEntry(item),
          children: [
            /* @__PURE__ */ jsx12(
              "span",
              {
                className: "flex h-6 w-6 shrink-0 items-center justify-center rounded-m12 text-[12px] font-bold",
                style: rankStyle(item.rank),
                children: item.rank
              }
            ),
            /* @__PURE__ */ jsx12("span", { className: "ink min-w-0 flex-1 truncate text-[13.5px] font-medium", children: item.name }),
            /* @__PURE__ */ jsx12("span", { className: "sub shrink-0 text-[11.5px]", children: `${item.reuse} \u590D\u7528` })
          ]
        },
        item.rank
      )) }),
      /* @__PURE__ */ jsx12(
        "p",
        {
          className: "sub mb-0 mt-3 border-0 border-t border-solid pt-2.5 text-[11px] leading-5",
          style: { borderColor: "rgba(122,174,192,0.24)" },
          children: "\u57FA\u4E8E\u540E\u7AEF\u5B9E\u65F6\u884C\u4E3A\u6570\u636E\u8BA1\u7B97\u7684\u6BCF\u65E5\u699C\u5355\u3002"
        }
      )
    ] }),
    /* @__PURE__ */ jsxs7(GlassPanel, { radius: 24, className: "p-5", children: [
      /* @__PURE__ */ jsx12(
        CardHead,
        {
          icon: /* @__PURE__ */ jsx12(IconStar, { size: 18, filled: true }),
          title: "\u4E3A\u4F60\u63A8\u8350",
          desc: "\u6839\u636E\u4F60\u8FD1\u671F\u6D4F\u89C8\u4E0E\u6240\u5728\u90E8\u95E8\u751F\u6210"
        }
      ),
      /* @__PURE__ */ jsx12("div", { className: "flex flex-col gap-0.5", children: HOME_RECOMMENDED.map((item) => /* @__PURE__ */ jsxs7(Row, { ariaLabel: `\u67E5\u770B ${item.title}`, onClick: () => openEntry(item), children: [
        /* @__PURE__ */ jsxs7("span", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsx12("span", { className: "ink block truncate text-[13.5px] font-semibold", children: item.title }),
          /* @__PURE__ */ jsx12("span", { className: "sub mt-0.5 block truncate text-[11.5px]", children: item.desc })
        ] }),
        /* @__PURE__ */ jsx12("span", { className: "sub shrink-0", children: /* @__PURE__ */ jsx12(IconArrowRight, { size: 14 }) })
      ] }, item.id)) })
    ] }),
    /* @__PURE__ */ jsxs7(GlassPanel, { radius: 24, className: "p-5", children: [
      /* @__PURE__ */ jsx12(CardHead, { icon: /* @__PURE__ */ jsx12(IconFilter, { size: 18 }), title: "\u70ED\u95E8\u6807\u7B7E", desc: "\u6700\u8FD1\u4E00\u5468\u88AB\u68C0\u7D22\u6700\u591A\u7684\u5173\u952E\u8BCD" }),
      /* @__PURE__ */ jsx12("div", { className: "flex flex-wrap gap-2", children: HOME_TAGS.map((t) => /* @__PURE__ */ jsx12(Tag, { tone: "cyan", children: t }, t)) })
    ] }),
    /* @__PURE__ */ jsxs7(
      GlassPanel,
      {
        radius: 20,
        className: "flex items-start gap-2.5 p-4",
        style: { background: "rgba(240,194,138,0.20)", border: "1px solid rgba(240,194,138,0.42)" },
        children: [
          /* @__PURE__ */ jsx12("span", { className: "mt-0.5 shrink-0", style: { color: "#8A5F22" }, children: /* @__PURE__ */ jsx12(IconShield, { size: 18 }) }),
          /* @__PURE__ */ jsxs7("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsx12("p", { className: "m-0 text-[12.5px] font-bold", style: { color: "#8A5F22" }, children: "\u5B89\u5168\u4E0E\u8FB9\u754C" }),
            /* @__PURE__ */ jsx12("p", { className: "sub m-0 mt-1 text-[11.5px] leading-5", children: HOME_SAFETY_NOTE })
          ] })
        ]
      }
    )
  ] });
}

// src/components/LoadingBlock.jsx
import React13 from "react";
import Skeleton from "@mui/material/Skeleton";
import CircularProgress from "@mui/material/CircularProgress";
import { jsx as jsx13, jsxs as jsxs8 } from "react/jsx-runtime";
function SkeletonCardGrid({ count = 6 }) {
  return /* @__PURE__ */ jsx13("div", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3", children: Array.from({ length: count }).map((_, i) => /* @__PURE__ */ jsxs8(GlassPanel, { radius: 24, className: "p-5", children: [
    /* @__PURE__ */ jsxs8("div", { className: "flex items-center gap-2", children: [
      /* @__PURE__ */ jsx13(Skeleton, { variant: "rounded", width: 64, height: 22, sx: { borderRadius: 999 } }),
      /* @__PURE__ */ jsx13(Skeleton, { variant: "rounded", width: 48, height: 22, sx: { borderRadius: 999 } })
    ] }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", height: 30, sx: { mt: 1.5 } }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", width: "86%" }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", width: "62%" }),
    /* @__PURE__ */ jsxs8("div", { className: "mt-4 flex items-center gap-3", children: [
      /* @__PURE__ */ jsx13(Skeleton, { variant: "circular", width: 32, height: 32 }),
      /* @__PURE__ */ jsx13(Skeleton, { variant: "text", width: 120 })
    ] })
  ] }, i)) });
}
function SkeletonDetail() {
  return /* @__PURE__ */ jsxs8(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
    /* @__PURE__ */ jsx13(Skeleton, { variant: "rounded", width: 110, height: 24, sx: { borderRadius: 999 } }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", height: 46, sx: { mt: 2 } }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", width: "46%" }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "rounded", height: 140, sx: { mt: 3, borderRadius: 4 } }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", sx: { mt: 3 } }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", width: "92%" }),
    /* @__PURE__ */ jsx13(Skeleton, { variant: "text", width: "78%" })
  ] });
}
function InlineSpinner({ text = "\u52A0\u8F7D\u4E2D\u2026" }) {
  return /* @__PURE__ */ jsxs8("div", { className: "flex items-center justify-center gap-3 py-10", children: [
    /* @__PURE__ */ jsx13(CircularProgress, { size: 22, thickness: 4.5 }),
    /* @__PURE__ */ jsx13("span", { className: "sub text-sm", children: text })
  ] });
}

// src/hooks/useSimulatedLoading.js
import { useEffect, useState } from "react";
function useSimulatedLoading(delay = 620, key = "default") {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => setLoading(false), delay);
    return () => clearTimeout(timer);
  }, [delay, key]);
  return loading;
}

// src/pages/HomePage.jsx
import { jsx as jsx14, jsxs as jsxs9 } from "react/jsx-runtime";
function HomePage() {
  const { state, dispatch, navigate, openPost } = useApp();
  const loading = useSimulatedLoading(560, "home");
  const list = visiblePosts(state);
  const hotPosts = list.filter((p) => p.hot).slice(0, 3);
  const feedPosts = list.filter((p) => !p.hot).slice(0, 9);
  const myPending = list.filter((p) => p.status === "pending-review");
  const totalReads = state.posts.reduce((sum, p) => sum + p.reads, 0);
  const goCategory = (category) => {
    dispatch({ type: "SET_SEARCH", patch: { category, keyword: "" } });
    navigate("discover");
  };
  const commentCount = (id) => (state.comments[id] || []).length;
  return (
    // 桌面（≥1024px）左右双栏：左信息流自适应，右侧栏固定 360px 且可独立滚动；
    // 移动 / 平板（<1024px）自动回落为单栏，侧栏排在信息流下方。
    /* @__PURE__ */ jsxs9("div", { className: "fade-up flex flex-col gap-7 lg:flex-row lg:items-start lg:gap-8", children: [
      /* @__PURE__ */ jsxs9("div", { className: "flex min-w-0 flex-1 flex-col gap-8", children: [
        /* @__PURE__ */ jsxs9(GlassPanel, { radius: 32, className: "relative overflow-hidden p-6 sm:p-9", children: [
          /* @__PURE__ */ jsx14(
            "div",
            {
              className: "pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full",
              style: {
                backgroundImage: "radial-gradient(circle, rgba(240,194,138,0.34) 0%, rgba(240,194,138,0) 70%)"
              }
            }
          ),
          /* @__PURE__ */ jsxs9("div", { className: "relative", children: [
            /* @__PURE__ */ jsx14(Tag, { tone: "gold", children: "\u5185\u90E8\u793E\u533A \xB7 \u6F14\u793A\u539F\u578B" }),
            /* @__PURE__ */ jsx14("h1", { className: "ink mb-0 mt-4 text-[28px] font-bold leading-tight sm:text-[38px]", children: "Skill \u5185\u4EAB" }),
            /* @__PURE__ */ jsxs9("p", { className: "sub mb-0 mt-3 max-w-2xl text-[15px] leading-7 sm:text-base", children: [
              "\u628A\u6563\u843D\u5728\u5404\u90E8\u95E8\u7684",
              /* @__PURE__ */ jsx14("strong", { className: "ink", children: "\u5DE5\u5177\u3001\u811A\u672C\u4E0E\u7ECF\u9A8C" }),
              "\uFF0C\u6C89\u6DC0\u6210\u4E00\u5904\u53EF\u68C0\u7D22\u3001\u53EF\u590D\u7528\u3001\u53EF\u8BC4\u4EF7\u7684\u516C\u5171\u8D44\u4EA7\u2014\u2014 \u8BA9\u505A\u8FC7\u4E00\u904D\u7684\u4E8B\uFF0C\u4E0D\u7528\u7B2C\u4E8C\u4E2A\u4EBA\u518D\u8E29\u4E00\u6B21\u5751\u3002"
            ] }),
            /* @__PURE__ */ jsxs9("div", { className: "mt-6 flex flex-wrap gap-3", children: [
              /* @__PURE__ */ jsx14(
                Button2,
                {
                  variant: "contained",
                  color: "primary",
                  startIcon: /* @__PURE__ */ jsx14(IconSearch, { size: 18 }),
                  onClick: () => navigate("discover"),
                  children: "\u53BB\u53D1\u73B0\u597D\u7528\u7684 Skill"
                }
              ),
              /* @__PURE__ */ jsx14(
                Button2,
                {
                  variant: "outlined",
                  color: "primary",
                  startIcon: /* @__PURE__ */ jsx14(IconPlus, { size: 18 }),
                  onClick: () => navigate("publish"),
                  children: "\u5206\u4EAB\u6211\u7684\u7ECF\u9A8C"
                }
              )
            ] }),
            /* @__PURE__ */ jsx14("div", { className: "mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4", children: [
              { label: "\u6C89\u6DC0\u5185\u5BB9", value: `${state.posts.filter((p) => p.status === "normal").length} \u6761` },
              { label: "\u8986\u76D6\u5206\u7C7B", value: `${CATEGORIES.length} \u7C7B` },
              { label: "\u7D2F\u8BA1\u9605\u8BFB", value: formatCount(totalReads) },
              { label: "\u53C2\u4E0E\u90E8\u95E8", value: "10 \u4E2A" }
            ].map((s) => /* @__PURE__ */ jsxs9(
              "div",
              {
                className: "rounded-m16 px-3.5 py-3",
                style: { background: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.6)" },
                children: [
                  /* @__PURE__ */ jsx14("p", { className: "ink m-0 text-lg font-bold", children: s.value }),
                  /* @__PURE__ */ jsx14("p", { className: "sub m-0 mt-0.5 text-xs", children: s.label })
                ]
              },
              s.label
            )) })
          ] })
        ] }),
        /* @__PURE__ */ jsxs9("section", { children: [
          /* @__PURE__ */ jsx14(
            SectionTitle,
            {
              title: "\u6309\u5206\u7C7B\u901B\u4E00\u901B",
              desc: "\u70B9\u51FB\u5206\u7C7B\u76F4\u63A5\u8FDB\u5165\u53D1\u73B0\u9875\uFF0C\u5DF2\u81EA\u52A8\u5E26\u4E0A\u7B5B\u9009\u6761\u4EF6",
              extra: /* @__PURE__ */ jsx14(
                Button2,
                {
                  size: "small",
                  endIcon: /* @__PURE__ */ jsx14(IconArrowRight, { size: 16 }),
                  onClick: () => navigate("discover"),
                  sx: { color: "#3D6E7F" },
                  children: "\u5168\u90E8\u5185\u5BB9"
                }
              )
            }
          ),
          /* @__PURE__ */ jsx14("div", { className: "flex flex-wrap gap-2.5", children: CATEGORIES.map((c) => {
            const meta = CATEGORY_META[c];
            const count = state.posts.filter((p) => p.category === c && p.status === "normal").length;
            return /* @__PURE__ */ jsxs9(
              "button",
              {
                type: "button",
                onClick: () => goCategory(c),
                className: "glass-thin glass-hover flex cursor-pointer items-center gap-2 rounded-full border-0 px-4 py-2.5 text-sm",
                style: { color: "#2F6274" },
                children: [
                  /* @__PURE__ */ jsx14("span", { children: meta.icon }),
                  /* @__PURE__ */ jsx14("span", { className: "font-semibold", children: c }),
                  /* @__PURE__ */ jsx14("span", { className: "sub text-xs", children: count })
                ]
              },
              c
            );
          }) })
        ] }),
        myPending.length > 0 ? /* @__PURE__ */ jsxs9(
          GlassPanel,
          {
            radius: 20,
            className: "flex flex-wrap items-center justify-between gap-3 px-5 py-4",
            style: { background: "rgba(240,194,138,0.20)" },
            children: [
              /* @__PURE__ */ jsxs9("div", { children: [
                /* @__PURE__ */ jsxs9("p", { className: "ink m-0 text-sm font-semibold", children: [
                  "\u4F60\u6709 ",
                  myPending.length,
                  " \u6761\u5185\u5BB9\u6B63\u5728\u5BA1\u6838\u4E2D"
                ] }),
                /* @__PURE__ */ jsx14("p", { className: "sub m-0 mt-1 text-xs", children: "\u5BA1\u6838\u671F\u95F4\u4EC5\u4F60\u672C\u4EBA\u53EF\u89C1\uFF0C\u901A\u8FC7\u540E\u4F1A\u81EA\u52A8\u51FA\u73B0\u5728\u5168\u5458\u4FE1\u606F\u6D41\u91CC\u3002" })
              ] }),
              /* @__PURE__ */ jsx14(Button2, { size: "small", variant: "outlined", color: "primary", onClick: () => navigate("profile"), children: "\u67E5\u770B\u6211\u7684\u53D1\u5E03" })
            ]
          }
        ) : null,
        /* @__PURE__ */ jsxs9("section", { children: [
          /* @__PURE__ */ jsx14(
            SectionTitle,
            {
              icon: /* @__PURE__ */ jsx14(IconSpark, { size: 20 }),
              title: "\u672C\u5468\u7CBE\u9009",
              desc: "\u6309\u9605\u8BFB\u91CF\u4E0E\u8BC4\u5206\u7EFC\u5408\u6392\u51FA\u7684\u9AD8\u4EF7\u503C\u5185\u5BB9"
            }
          ),
          loading ? /* @__PURE__ */ jsx14(SkeletonCardGrid, { count: 3 }) : /* @__PURE__ */ jsx14("div", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2", children: hotPosts.map((p) => /* @__PURE__ */ jsx14(
            PostCard,
            {
              post: p,
              onOpen: openPost,
              commentCount: commentCount(p.id),
              favorited: state.favorites.includes(p.id)
            },
            p.id
          )) })
        ] }),
        /* @__PURE__ */ jsxs9("section", { children: [
          /* @__PURE__ */ jsx14(
            SectionTitle,
            {
              title: "\u6700\u65B0\u6C89\u6DC0",
              desc: "\u6765\u81EA\u5404\u90E8\u95E8\u540C\u4E8B\u7684\u6301\u7EED\u5206\u4EAB",
              extra: /* @__PURE__ */ jsx14(
                Button2,
                {
                  size: "small",
                  endIcon: /* @__PURE__ */ jsx14(IconArrowRight, { size: 16 }),
                  onClick: () => navigate("discover"),
                  sx: { color: "#3D6E7F" },
                  children: "\u67E5\u770B\u66F4\u591A"
                }
              )
            }
          ),
          loading ? /* @__PURE__ */ jsx14(SkeletonCardGrid, { count: 6 }) : /* @__PURE__ */ jsx14("div", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2", children: feedPosts.map((p) => /* @__PURE__ */ jsx14(
            PostCard,
            {
              post: p,
              onOpen: openPost,
              commentCount: commentCount(p.id),
              favorited: state.favorites.includes(p.id),
              ownerNote: p.status === "pending-review" ? "\u5BA1\u6838\u4E2D \xB7 \u5F53\u524D\u4EC5\u4F60\u672C\u4EBA\u53EF\u89C1" : ""
            },
            p.id
          )) })
        ] }),
        /* @__PURE__ */ jsxs9(GlassPanel, { radius: 24, className: "p-6 sm:p-7", children: [
          /* @__PURE__ */ jsx14(
            SectionTitle,
            {
              title: "\u793E\u533A\u505A\u4EC0\u4E48\uFF0C\u4E0D\u505A\u4EC0\u4E48",
              desc: "\u8FB9\u754C\u6E05\u6670\uFF0C\u624D\u597D\u63A8\u5E7F"
            }
          ),
          /* @__PURE__ */ jsxs9("div", { className: "grid grid-cols-1 gap-4 md:grid-cols-2", children: [
            /* @__PURE__ */ jsxs9(
              "div",
              {
                className: "rounded-m20 p-5",
                style: { background: "rgba(122,174,192,0.14)", border: "1px solid rgba(122,174,192,0.3)" },
                children: [
                  /* @__PURE__ */ jsx14("p", { className: "ink m-0 text-sm font-bold", children: "\u6211\u4EEC\u505A" }),
                  /* @__PURE__ */ jsxs9("ul", { className: "sub m-0 mt-2.5 space-y-1.5 pl-5 text-[13px] leading-6", children: [
                    /* @__PURE__ */ jsx14("li", { children: "\u5185\u5BB9\u6C89\u6DC0\uFF1A\u6280\u80FD\u4E0E\u7ECF\u9A8C\u7EDF\u4E00\u6536\u53E3\uFF0C\u53EF\u68C0\u7D22" }),
                    /* @__PURE__ */ jsx14("li", { children: "\u8D28\u91CF\u7B5B\u9009\uFF1A\u8BC4\u5206\u3001\u6536\u85CF\u3001\u8BC4\u8BBA\u5F62\u6210\u81EA\u7136\u6392\u5E8F" }),
                    /* @__PURE__ */ jsx14("li", { children: "\u83B7\u53D6\u5BFC\u822A\uFF1A\u7ED9\u51FA\u4ED3\u5E93\u94FE\u63A5\u3001\u4E0B\u8F7D\u5165\u53E3\u4E0E\u5BFC\u5165\u6307\u5F15" }),
                    /* @__PURE__ */ jsx14("li", { children: "\u5408\u89C4\u515C\u5E95\uFF1A\u654F\u611F\u8BCD\u62E6\u622A + \u4EBA\u5DE5\u5BA1\u6838 + \u5BA1\u8BA1\u7559\u75D5" })
                  ] })
                ]
              }
            ),
            /* @__PURE__ */ jsxs9(
              "div",
              {
                className: "rounded-m20 p-5",
                style: { background: "rgba(240,194,138,0.16)", border: "1px solid rgba(240,194,138,0.36)" },
                children: [
                  /* @__PURE__ */ jsx14("p", { className: "ink m-0 text-sm font-bold", children: "\u6211\u4EEC\u4E0D\u505A" }),
                  /* @__PURE__ */ jsxs9("ul", { className: "sub m-0 mt-2.5 space-y-1.5 pl-5 text-[13px] leading-6", children: [
                    /* @__PURE__ */ jsx14("li", { children: "\u4E0D\u6258\u7BA1\u3001\u4E0D\u5B89\u88C5\u3001\u4E0D\u4EE3\u4E3A\u8FD0\u884C\u4EFB\u4F55 Skill" }),
                    /* @__PURE__ */ jsx14("li", { children: "\u4E0D\u63A5\u7BA1\u4EFB\u4F55\u4E1A\u52A1\u7CFB\u7EDF\u8D26\u53F7\u4E0E\u6570\u636E\u6743\u9650" }),
                    /* @__PURE__ */ jsx14("li", { children: "\u4E0D\u66FF\u4EE3\u65E2\u6709\u7684\u6280\u672F\u6587\u6863\u5E73\u53F0\u4E0E\u5DE5\u5355\u6D41\u7A0B" }),
                    /* @__PURE__ */ jsx14("li", { children: "\u4E0D\u627F\u8BFA\u5185\u5BB9\u7684\u751F\u4EA7\u53EF\u7528\u6027\uFF0C\u4F7F\u7528\u8005\u81EA\u884C\u8BC4\u4F30" })
                  ] })
                ]
              }
            )
          ] })
        ] })
      ] }),
      /* @__PURE__ */ jsx14("aside", { className: "w-full shrink-0 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:w-[360px] lg:overflow-y-auto lg:pr-1", children: /* @__PURE__ */ jsx14(HomeSidebar, {}) })
    ] })
  );
}

// src/pages/DiscoverPage.jsx
import React16, { useMemo as useMemo2 } from "react";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import IconButton2 from "@mui/material/IconButton";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";

// src/components/EmptyState.jsx
import React15 from "react";
import Button3 from "@mui/material/Button";
import { jsx as jsx15, jsxs as jsxs10 } from "react/jsx-runtime";
function EmptyState({
  icon = "\u{1F343}",
  title = "\u8FD9\u91CC\u8FD8\u6CA1\u6709\u5185\u5BB9",
  desc = "",
  actionText = "",
  onAction,
  compact = false
}) {
  return /* @__PURE__ */ jsxs10(
    "div",
    {
      className: `flex flex-col items-center justify-center text-center ${compact ? "py-8 px-4" : "py-14 px-6"}`,
      children: [
        /* @__PURE__ */ jsx15(
          "div",
          {
            className: "mb-4 flex items-center justify-center rounded-full",
            style: {
              width: compact ? 52 : 72,
              height: compact ? 52 : 72,
              fontSize: compact ? 24 : 32,
              background: "rgba(255,255,255,0.66)",
              border: "1px solid rgba(255,255,255,0.7)",
              boxShadow: "0 6px 18px rgba(31,31,31,0.08)"
            },
            children: /* @__PURE__ */ jsx15("span", { children: icon })
          }
        ),
        /* @__PURE__ */ jsx15("p", { className: `ink font-semibold ${compact ? "text-sm" : "text-base"}`, style: { margin: 0 }, children: title }),
        desc ? /* @__PURE__ */ jsx15("p", { className: "sub mt-2 max-w-md text-sm leading-6", style: { margin: "8px 0 0" }, children: desc }) : null,
        actionText && onAction ? /* @__PURE__ */ jsx15(Button3, { variant: "outlined", color: "primary", className: "mt-5", onClick: onAction, children: actionText }) : null
      ]
    }
  );
}

// src/pages/DiscoverPage.jsx
import { jsx as jsx16, jsxs as jsxs11 } from "react/jsx-runtime";
var SORTS = [
  { value: "hot", label: "\u70ED\u95E8" },
  { value: "new", label: "\u6700\u65B0" },
  { value: "rating", label: "\u8BC4\u5206" }
];
function DiscoverPage() {
  const { state, dispatch, openPost } = useApp();
  const { keyword, category, sort } = state.search;
  const loading = useSimulatedLoading(520, `discover-${category}`);
  const results = useMemo2(() => selectDiscoverResults(state), [state, keyword, category, sort]);
  const setSearch = (patch) => dispatch({ type: "SET_SEARCH", patch });
  const commentCount = (id) => (state.comments[id] || []).length;
  return /* @__PURE__ */ jsxs11("div", { className: "fade-up flex flex-col gap-6", children: [
    /* @__PURE__ */ jsxs11(GlassPanel, { radius: 28, className: "p-5 sm:p-6", children: [
      /* @__PURE__ */ jsx16("h1", { className: "ink m-0 text-xl font-bold sm:text-2xl", children: "\u53D1\u73B0 \xB7 \u627E\u5230\u80FD\u76F4\u63A5\u7528\u7684\u4E1C\u897F" }),
      /* @__PURE__ */ jsx16("p", { className: "sub m-0 mb-5 mt-2 text-sm leading-6", children: "\u652F\u6301\u6807\u9898\u3001\u6458\u8981\u3001\u6807\u7B7E\u3001\u4F5C\u8005\u3001\u90E8\u95E8\u5168\u5B57\u6BB5\u5B9E\u65F6\u5339\u914D\uFF0C\u8F93\u5165\u5373\u7B5B\u3002" }),
      /* @__PURE__ */ jsx16(
        TextField,
        {
          fullWidth: true,
          size: "medium",
          placeholder: "\u8BD5\u8BD5\u641C\u300C\u5468\u62A5\u300D\u300C\u8131\u654F\u300D\u300CPrompt\u300D\u300CExcel\u300D",
          value: keyword,
          onChange: (e) => setSearch({ keyword: e.target.value }),
          InputProps: {
            startAdornment: /* @__PURE__ */ jsx16(InputAdornment, { position: "start", children: /* @__PURE__ */ jsx16("span", { style: { color: "#3D6E7F", display: "flex" }, children: /* @__PURE__ */ jsx16(IconSearch, { size: 20 }) }) }),
            endAdornment: keyword ? /* @__PURE__ */ jsx16(InputAdornment, { position: "end", children: /* @__PURE__ */ jsx16(IconButton2, { size: "small", onClick: () => setSearch({ keyword: "" }), sx: { color: "#3D6E7F" }, children: /* @__PURE__ */ jsx16(IconClose, { size: 18 }) }) }) : null
          }
        }
      ),
      /* @__PURE__ */ jsxs11("div", { className: "mt-5 flex flex-wrap items-center gap-2", children: [
        /* @__PURE__ */ jsxs11("span", { className: "sub mr-1 flex items-center gap-1.5 text-xs font-semibold", children: [
          /* @__PURE__ */ jsx16(IconFilter, { size: 15 }),
          " \u5206\u7C7B"
        ] }),
        ["\u5168\u90E8", ...CATEGORIES].map((c) => {
          const active = category === c;
          const meta = CATEGORY_META[c];
          return /* @__PURE__ */ jsxs11(
            "button",
            {
              type: "button",
              onClick: () => setSearch({ category: c }),
              className: "cursor-pointer rounded-full border-0 px-3.5 py-1.5 text-[13px] transition-all",
              style: {
                background: active ? "rgba(122,174,192,0.26)" : "rgba(255,255,255,0.56)",
                color: active ? "#2F6274" : "#3D6E7F",
                fontWeight: active ? 700 : 500,
                boxShadow: active ? "inset 0 0 0 1px rgba(122,174,192,0.55)" : "inset 0 0 0 1px rgba(255,255,255,0.6)"
              },
              children: [
                meta ? `${meta.icon} ` : "",
                c
              ]
            },
            c
          );
        })
      ] }),
      /* @__PURE__ */ jsxs11("div", { className: "mt-5 flex flex-wrap items-center justify-between gap-3", children: [
        /* @__PURE__ */ jsx16(
          ToggleButtonGroup,
          {
            exclusive: true,
            size: "small",
            value: sort,
            onChange: (_, v) => v && setSearch({ sort: v }),
            sx: {
              background: "rgba(255,255,255,0.56)",
              borderRadius: "999px",
              padding: "3px",
              "& .MuiToggleButton-root": {
                border: 0,
                borderRadius: "999px !important",
                px: 2.2,
                color: "#3D6E7F",
                fontSize: 13
              },
              "& .Mui-selected": {
                background: "rgba(122,174,192,0.28) !important",
                color: "#2F6274 !important",
                fontWeight: 700
              }
            },
            children: SORTS.map((s) => /* @__PURE__ */ jsx16(ToggleButton, { value: s.value, children: s.label }, s.value))
          }
        ),
        /* @__PURE__ */ jsxs11("span", { className: "sub text-sm", children: [
          "\u5171 ",
          /* @__PURE__ */ jsx16("strong", { className: "ink", children: results.length }),
          " \u6761\u7ED3\u679C",
          keyword ? ` \xB7 \u5173\u952E\u8BCD\u300C${keyword}\u300D` : ""
        ] })
      ] })
    ] }),
    loading ? /* @__PURE__ */ jsx16(SkeletonCardGrid, { count: 6 }) : results.length === 0 ? /* @__PURE__ */ jsx16(GlassPanel, { radius: 28, children: /* @__PURE__ */ jsx16(
      EmptyState,
      {
        icon: "\u{1F50D}",
        title: "\u6CA1\u6709\u627E\u5230\u5339\u914D\u7684\u5185\u5BB9",
        desc: keyword ? `\u6362\u4E2A\u5173\u952E\u8BCD\u8BD5\u8BD5\uFF0C\u6216\u8005\u628A\u300C${keyword}\u300D\u53D1\u5E03\u6210\u4E00\u6761\u65B0\u5185\u5BB9\uFF0C\u8BA9\u4E0B\u4E00\u4E2A\u641C\u7684\u4EBA\u80FD\u627E\u5230\u3002` : "\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u6CA1\u6709\u5185\u5BB9\uFF0C\u8BD5\u8BD5\u5207\u6362\u5206\u7C7B\u3002",
        actionText: "\u6E05\u7A7A\u7B5B\u9009\u6761\u4EF6",
        onAction: () => setSearch({ keyword: "", category: "\u5168\u90E8" })
      }
    ) }) : /* @__PURE__ */ jsx16("div", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3", children: results.map((p) => /* @__PURE__ */ jsx16(
      PostCard,
      {
        post: p,
        onOpen: openPost,
        commentCount: commentCount(p.id),
        favorited: state.favorites.includes(p.id),
        ownerNote: p.status === "pending-review" ? "\u5BA1\u6838\u4E2D \xB7 \u5F53\u524D\u4EC5\u4F60\u672C\u4EBA\u53EF\u89C1" : ""
      },
      p.id
    )) })
  ] });
}

// src/pages/DetailPage.jsx
import React18, { useState as useState3 } from "react";
import Button4 from "@mui/material/Button";
import TextField2 from "@mui/material/TextField";
import Dialog2 from "@mui/material/Dialog";
import DialogTitle2 from "@mui/material/DialogTitle";
import DialogContent2 from "@mui/material/DialogContent";
import DialogActions from "@mui/material/DialogActions";
import Alert2 from "@mui/material/Alert";

// src/components/RatingStars.jsx
import React17, { useState as useState2 } from "react";
import { jsx as jsx17, jsxs as jsxs12 } from "react/jsx-runtime";
function RatingStars({
  value = 0,
  onChange,
  readOnly = false,
  size = 20,
  showText = false,
  disabled = false
}) {
  const [hover, setHover] = useState2(0);
  const shown = hover || value;
  return /* @__PURE__ */ jsxs12("div", { className: "flex items-center gap-2", children: [
    /* @__PURE__ */ jsx17("div", { className: "flex items-center gap-0.5", onMouseLeave: () => setHover(0), children: [1, 2, 3, 4, 5].map((n) => {
      const filled = n <= Math.round(shown);
      const interactive = !readOnly && !disabled;
      return /* @__PURE__ */ jsx17(
        "button",
        {
          type: "button",
          disabled: !interactive,
          "aria-label": `${n} \u661F`,
          onMouseEnter: () => interactive && setHover(n),
          onClick: () => interactive && onChange && onChange(n),
          className: `border-0 bg-transparent p-0 leading-none transition-transform ${interactive ? "cursor-pointer hover:scale-110" : "cursor-default"} ${disabled ? "opacity-45" : ""}`,
          style: { color: filled ? "#F0C28A" : "rgba(61,110,127,0.35)" },
          children: /* @__PURE__ */ jsx17(IconStar, { filled, size })
        },
        n
      );
    }) }),
    showText ? /* @__PURE__ */ jsx17("span", { className: "text-sm sub", children: value ? `\u4F60\u7ED9\u4E86 ${value} \u661F` : disabled ? "\u767B\u5F55\u540E\u53EF\u8BC4\u5206" : "\u70B9\u51FB\u661F\u661F\u6253\u5206" }) : null
  ] });
}

// src/pages/DetailPage.jsx
import { jsx as jsx18, jsxs as jsxs13 } from "react/jsx-runtime";
function Stat({ icon, value, label, tone = "#3D6E7F" }) {
  return /* @__PURE__ */ jsxs13(
    "div",
    {
      className: "flex flex-1 flex-col items-center gap-1 rounded-m16 px-3 py-3",
      style: { background: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.6)" },
      children: [
        /* @__PURE__ */ jsxs13("span", { className: "flex items-center gap-1.5 text-base font-bold", style: { color: tone }, children: [
          icon,
          value
        ] }),
        /* @__PURE__ */ jsx18("span", { className: "sub text-[11px]", children: label })
      ]
    }
  );
}
function DetailPage() {
  const { state, backToFeed, toggleFavorite, ratePost, addComment, showToast } = useApp();
  const post = state.posts.find((p) => p.id === state.selectedPostId);
  const loading = useSimulatedLoading(560, state.selectedPostId || "none");
  const [guideOpen, setGuideOpen] = useState3(false);
  const [draftComment, setDraftComment] = useState3("");
  const [draftRating, setDraftRating] = useState3(0);
  if (!post) {
    return /* @__PURE__ */ jsx18(GlassPanel, { radius: 28, className: "fade-up", children: /* @__PURE__ */ jsx18(
      EmptyState,
      {
        icon: "\u{1F4C4}",
        title: "\u6CA1\u6709\u9009\u4E2D\u4EFB\u4F55\u5185\u5BB9",
        desc: "\u8BF7\u4ECE\u9996\u9875\u6216\u53D1\u73B0\u9875\u70B9\u51FB\u4E00\u5F20\u5361\u7247\u8FDB\u5165\u8BE6\u60C5\u3002",
        actionText: "\u56DE\u5230\u5217\u8868",
        onAction: backToFeed
      }
    ) });
  }
  if (loading) {
    return /* @__PURE__ */ jsx18("div", { className: "fade-up", children: /* @__PURE__ */ jsx18(SkeletonDetail, {}) });
  }
  const meta = CATEGORY_META[post.category] || { icon: "\u{1F4E6}" };
  const comments = state.comments[post.id] || [];
  const favorited = state.favorites.includes(post.id);
  const myRating = state.ratings[post.id] || 0;
  const unavailable = post.status === "taken-down" || post.status === "rejected";
  const loggedIn = state.auth.isLoggedIn;
  const copyLink = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(post.acquire.link);
      }
      showToast("\u4ED3\u5E93\u94FE\u63A5\u5DF2\u590D\u5236\u5230\u526A\u8D34\u677F\uFF08\u6F14\u793A\u6001\uFF09", "success");
    } catch (err) {
      showToast("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u4E2D\u94FE\u63A5\u6587\u672C", "error");
    }
  };
  const downloadZip = () => {
    showToast(`\u5DF2\u89E6\u53D1\u4E0B\u8F7D\uFF1A${post.acquire.zip}\uFF08\u6F14\u793A\u5360\u4F4D\uFF0C\u4E0D\u4EA7\u751F\u771F\u5B9E\u6587\u4EF6\uFF09`, "info");
  };
  const submitComment = () => {
    const text = draftComment.trim();
    if (!text) {
      showToast("\u8BC4\u4EF7\u5185\u5BB9\u4E0D\u80FD\u4E3A\u7A7A", "error");
      return;
    }
    addComment(post.id, post.title, text, draftRating);
    if (state.auth.isLoggedIn) {
      setDraftComment("");
      setDraftRating(0);
    }
  };
  return /* @__PURE__ */ jsxs13("div", { className: "fade-up flex flex-col gap-5", children: [
    /* @__PURE__ */ jsx18(
      Button4,
      {
        startIcon: /* @__PURE__ */ jsx18(IconArrowLeft, { size: 18 }),
        onClick: backToFeed,
        sx: { alignSelf: "flex-start", color: "#3D6E7F" },
        children: "\u8FD4\u56DE\u5217\u8868"
      }
    ),
    /* @__PURE__ */ jsxs13(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-center gap-2", children: [
        /* @__PURE__ */ jsxs13(Tag, { tone: "cyan", children: [
          meta.icon,
          " ",
          post.category
        ] }),
        /* @__PURE__ */ jsx18(Tag, { tone: "muted", children: post.type === "skill" ? "\u6280\u80FD" : "\u7ECF\u9A8C" }),
        /* @__PURE__ */ jsx18(StatusChip, { status: post.status, hot: post.hot }),
        (post.tags || []).map((t) => /* @__PURE__ */ jsxs13(Tag, { tone: "muted", size: "xs", children: [
          "#",
          t
        ] }, t))
      ] }),
      /* @__PURE__ */ jsx18("h1", { className: "ink mb-0 mt-4 text-[22px] font-bold leading-8 sm:text-[28px] sm:leading-10", children: post.title }),
      /* @__PURE__ */ jsxs13("div", { className: "mt-4 flex flex-wrap items-center gap-3", children: [
        /* @__PURE__ */ jsx18(
          "div",
          {
            className: "flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white",
            style: { background: "linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)" },
            children: post.author.name.slice(0, 1)
          }
        ),
        /* @__PURE__ */ jsxs13("div", { children: [
          /* @__PURE__ */ jsx18("p", { className: "ink m-0 text-sm font-semibold", children: post.author.name }),
          /* @__PURE__ */ jsxs13("p", { className: "sub m-0 text-xs", children: [
            post.author.dept,
            " \xB7 \u53D1\u5E03\u4E8E ",
            post.createdAt
          ] })
        ] })
      ] }),
      post.status === "pending-review" ? /* @__PURE__ */ jsx18(Alert2, { severity: "warning", sx: { mt: 3, borderRadius: "16px" }, children: "\u8BE5\u5185\u5BB9\u6B63\u5728\u5BA1\u6838\u4E2D\uFF0C\u5F53\u524D\u4EC5\u4F5C\u8005\u672C\u4EBA\u53EF\u89C1\uFF0C\u901A\u8FC7\u540E\u624D\u4F1A\u51FA\u73B0\u5728\u5168\u5458\u4FE1\u606F\u6D41\u3002" }) : null,
      post.status === "taken-down" ? /* @__PURE__ */ jsx18(Alert2, { severity: "error", sx: { mt: 3, borderRadius: "16px" }, children: "\u8BE5\u5185\u5BB9\u5DF2\u88AB\u7BA1\u7406\u5458\u4E0B\u67B6\uFF0C\u4EC5\u5728\u7BA1\u7406\u540E\u53F0\u7559\u6863\uFF0C\u4E0D\u63D0\u4F9B\u4EFB\u4F55\u83B7\u53D6\u65B9\u5F0F\u3002" }) : null,
      post.status === "rejected" ? /* @__PURE__ */ jsxs13(Alert2, { severity: "error", sx: { mt: 3, borderRadius: "16px" }, children: [
        "\u5BA1\u6838\u672A\u901A\u8FC7\uFF1A",
        post.rejectReason || "\u5185\u5BB9\u4E0D\u7B26\u5408\u793E\u533A\u89C4\u8303\u3002"
      ] }) : null,
      post.status === "removed" ? /* @__PURE__ */ jsx18(Alert2, { severity: "info", sx: { mt: 3, borderRadius: "16px" }, children: "\u8BE5\u5185\u5BB9\u5DF2\u88AB\u4F5C\u8005\u64A4\u56DE\uFF0C\u4EC5\u5728\u300C\u6211\u7684\u53D1\u5E03\u300D\u4E2D\u7559\u6863\u3002" }) : null,
      /* @__PURE__ */ jsxs13("div", { className: "mt-6 flex flex-wrap gap-3", children: [
        /* @__PURE__ */ jsx18(Stat, { icon: /* @__PURE__ */ jsx18(IconEye, { size: 16 }), value: formatCount(post.reads), label: "\u9605\u8BFB" }),
        /* @__PURE__ */ jsx18(Stat, { icon: /* @__PURE__ */ jsx18(IconBookmark, { size: 16 }), value: formatCount(post.favs), label: "\u6536\u85CF" }),
        /* @__PURE__ */ jsx18(
          Stat,
          {
            icon: /* @__PURE__ */ jsx18(IconStar, { size: 16, filled: true }),
            value: `${formatRating(post.rating)}`,
            label: `${post.ratingCount} \u4EBA\u8BC4\u5206`,
            tone: "#B08337"
          }
        ),
        /* @__PURE__ */ jsx18(Stat, { icon: /* @__PURE__ */ jsx18(IconComment, { size: 16 }), value: comments.length, label: "\u8BC4\u4EF7" })
      ] })
    ] }),
    /* @__PURE__ */ jsxs13(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsx18("h2", { className: "ink m-0 text-lg font-bold", children: "\u5185\u5BB9\u7B80\u4ECB" }),
      /* @__PURE__ */ jsx18("p", { className: "sub mb-0 mt-3 text-[15px] leading-7", children: post.summary }),
      /* @__PURE__ */ jsx18("h2", { className: "ink mb-0 mt-7 text-lg font-bold", children: "\u6838\u5FC3\u8981\u70B9" }),
      /* @__PURE__ */ jsx18("ul", { className: "sub mb-0 mt-3 space-y-2.5 pl-0 text-[15px] leading-7", style: { listStyle: "none" }, children: post.points.map((point, i) => /* @__PURE__ */ jsxs13("li", { className: "flex gap-3", children: [
        /* @__PURE__ */ jsx18(
          "span",
          {
            className: "mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold",
            style: { background: "rgba(122,174,192,0.24)", color: "#2F6274" },
            children: i + 1
          }
        ),
        /* @__PURE__ */ jsx18("span", { children: point })
      ] }, i)) }),
      /* @__PURE__ */ jsx18("h2", { className: "ink mb-0 mt-7 text-lg font-bold", children: "\u4F7F\u7528\u5EFA\u8BAE" }),
      /* @__PURE__ */ jsx18("p", { className: "sub mb-0 mt-3 text-[15px] leading-7", children: post.usage })
    ] }),
    /* @__PURE__ */ jsxs13(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsx18("h2", { className: "ink m-0 text-lg font-bold", children: "\u83B7\u53D6\u65B9\u5F0F" }),
      /* @__PURE__ */ jsx18("p", { className: "sub m-0 mb-5 mt-2 text-sm leading-6", children: "\u793E\u533A\u53EA\u505A\u83B7\u53D6\u5BFC\u822A\uFF0C\u4E0D\u6258\u7BA1\u3001\u4E0D\u5B89\u88C5\u3001\u4E0D\u4EE3\u4E3A\u8FD0\u884C\u4EFB\u4F55 Skill\u3002\u4EE5\u4E0B\u6309\u94AE\u5747\u4E3A\u6F14\u793A\u5360\u4F4D\u3002" }),
      /* @__PURE__ */ jsxs13(
        "div",
        {
          className: "mb-5 flex items-center gap-2 overflow-x-auto rounded-m16 px-4 py-3 font-mono text-[13px]",
          style: { background: "rgba(31,31,31,0.05)", color: "#2F6274" },
          children: [
            /* @__PURE__ */ jsx18(IconLink, { size: 16 }),
            /* @__PURE__ */ jsx18("span", { className: "whitespace-nowrap", children: post.acquire.link })
          ]
        }
      ),
      /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap gap-3", children: [
        /* @__PURE__ */ jsx18(
          Button4,
          {
            variant: "contained",
            color: "primary",
            startIcon: /* @__PURE__ */ jsx18(IconLink, { size: 18 }),
            onClick: copyLink,
            disabled: unavailable,
            children: "\u590D\u5236\u94FE\u63A5"
          }
        ),
        /* @__PURE__ */ jsx18(
          Button4,
          {
            variant: "outlined",
            color: "primary",
            startIcon: /* @__PURE__ */ jsx18(IconDownload, { size: 18 }),
            onClick: downloadZip,
            disabled: unavailable,
            children: "\u4E0B\u8F7D ZIP \u5360\u4F4D"
          }
        ),
        /* @__PURE__ */ jsx18(
          Button4,
          {
            variant: "outlined",
            color: "primary",
            startIcon: /* @__PURE__ */ jsx18(IconBook, { size: 18 }),
            onClick: () => setGuideOpen(true),
            children: "\u67E5\u770B\u5BFC\u5165\u6307\u5F15"
          }
        )
      ] }),
      unavailable ? /* @__PURE__ */ jsxs13("p", { className: "sub m-0 mt-3 text-xs", children: [
        "\u8BE5\u5185\u5BB9\u5DF2",
        post.status === "taken-down" ? "\u4E0B\u67B6" : "\u88AB\u62D2\u7EDD",
        "\uFF0C\u83B7\u53D6\u6309\u94AE\u5904\u4E8E\u7981\u7528\u6001\u3002"
      ] }) : null
    ] }),
    /* @__PURE__ */ jsxs13(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsx18("h2", { className: "ink m-0 text-lg font-bold", children: "\u7528\u5B8C\u7ED9\u4E2A\u53CD\u9988" }),
      /* @__PURE__ */ jsx18("p", { className: "sub m-0 mb-5 mt-2 text-sm leading-6", children: loggedIn ? "\u6536\u85CF\u4E0E\u8BC4\u5206\u4F1A\u5F71\u54CD\u793E\u533A\u6392\u5E8F\uFF0C\u4E5F\u662F\u4F5C\u8005\u6301\u7EED\u5206\u4EAB\u7684\u52A8\u529B\u3002" : "\u5F53\u524D\u4E3A\u672A\u767B\u5F55\u6001\uFF0C\u6536\u85CF\u4E0E\u8BC4\u5206\u4F1A\u5F15\u5BFC\u4F60\u5148\u767B\u5F55\u516C\u53F8\u8D26\u53F7\u3002" }),
      /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-center gap-4", children: [
        /* @__PURE__ */ jsx18(
          Button4,
          {
            variant: favorited ? "contained" : "outlined",
            color: favorited ? "secondary" : "primary",
            startIcon: /* @__PURE__ */ jsx18(IconBookmark, { size: 18, filled: favorited }),
            onClick: () => toggleFavorite(post.id),
            children: favorited ? "\u5DF2\u6536\u85CF" : "\u6536\u85CF"
          }
        ),
        /* @__PURE__ */ jsx18(
          "div",
          {
            className: "flex items-center gap-3 rounded-full px-4 py-2",
            style: { background: "rgba(255,255,255,0.56)" },
            children: /* @__PURE__ */ jsx18(
              RatingStars,
              {
                value: myRating,
                onChange: (v) => ratePost(post.id, v),
                showText: true,
                disabled: !loggedIn
              }
            )
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxs13(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsxs13("h2", { className: "ink m-0 text-lg font-bold", children: [
        "\u8BC4\u4EF7\uFF08",
        comments.length,
        "\uFF09"
      ] }),
      /* @__PURE__ */ jsxs13("div", { className: "mt-5", children: [
        /* @__PURE__ */ jsx18(
          TextField2,
          {
            fullWidth: true,
            multiline: true,
            minRows: 3,
            placeholder: loggedIn ? "\u8BF4\u8BF4\u8FD9\u4E2A\u5185\u5BB9\u5E2E\u4F60\u89E3\u51B3\u4E86\u4EC0\u4E48\u95EE\u9898\u2026" : "\u767B\u5F55\u540E\u53EF\u4EE5\u53D1\u8868\u8BC4\u4EF7",
            value: draftComment,
            onChange: (e) => setDraftComment(e.target.value)
          }
        ),
        /* @__PURE__ */ jsxs13("div", { className: "mt-3 flex flex-wrap items-center justify-between gap-3", children: [
          /* @__PURE__ */ jsxs13("div", { className: "flex items-center gap-2", children: [
            /* @__PURE__ */ jsx18("span", { className: "sub text-sm", children: "\u9644\u5E26\u8BC4\u5206" }),
            /* @__PURE__ */ jsx18(RatingStars, { value: draftRating, onChange: setDraftRating, size: 18, disabled: !loggedIn })
          ] }),
          /* @__PURE__ */ jsx18(Button4, { variant: "contained", color: "primary", onClick: submitComment, children: "\u53D1\u5E03\u8BC4\u4EF7" })
        ] })
      ] }),
      /* @__PURE__ */ jsx18("div", { className: "mt-6 flex flex-col gap-3", children: comments.length === 0 ? /* @__PURE__ */ jsx18(
        EmptyState,
        {
          compact: true,
          icon: "\u{1F4AC}",
          title: "\u8FD8\u6CA1\u6709\u4EBA\u8BC4\u4EF7",
          desc: "\u6210\u4E3A\u7B2C\u4E00\u4E2A\u53CD\u9988\u7684\u4EBA\uFF0C\u8BA9\u540E\u9762\u7684\u4EBA\u5C11\u8D70\u5F2F\u8DEF\u3002"
        }
      ) : comments.map((c) => /* @__PURE__ */ jsxs13(
        "div",
        {
          className: "rounded-m20 p-4",
          style: {
            background: c.mine ? "rgba(240,194,138,0.16)" : "rgba(255,255,255,0.55)",
            border: "1px solid rgba(255,255,255,0.6)"
          },
          children: [
            /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-center gap-2", children: [
              /* @__PURE__ */ jsx18(
                "div",
                {
                  className: "flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-semibold text-white",
                  style: { background: "linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)" },
                  children: c.author.name.slice(0, 1)
                }
              ),
              /* @__PURE__ */ jsx18("span", { className: "ink text-[13px] font-semibold", children: c.author.name }),
              /* @__PURE__ */ jsx18("span", { className: "sub text-[11px]", children: c.author.dept }),
              c.mine ? /* @__PURE__ */ jsx18(Tag, { tone: "gold", size: "xs", children: "\u6211\u7684\u8BC4\u4EF7" }) : null,
              c.rating ? /* @__PURE__ */ jsxs13("span", { className: "flex items-center gap-1 text-[12px]", style: { color: "#B08337" }, children: [
                /* @__PURE__ */ jsx18(IconStar, { size: 13, filled: true }),
                " ",
                c.rating
              ] }) : null,
              /* @__PURE__ */ jsx18("span", { className: "sub ml-auto text-[11px]", children: c.at })
            ] }),
            /* @__PURE__ */ jsx18("p", { className: "ink mb-0 mt-2.5 text-sm leading-6", children: c.content })
          ]
        },
        c.id
      )) })
    ] }),
    /* @__PURE__ */ jsxs13(Dialog2, { open: guideOpen, onClose: () => setGuideOpen(false), fullWidth: true, maxWidth: "sm", children: [
      /* @__PURE__ */ jsx18(DialogTitle2, { sx: { fontWeight: 700 }, children: "\u5BFC\u5165\u6307\u5F15" }),
      /* @__PURE__ */ jsxs13(DialogContent2, { children: [
        /* @__PURE__ */ jsx18("p", { className: "sub m-0 mb-4 text-sm leading-6", children: "\u4EE5\u4E0B\u6B65\u9AA4\u4E3A\u6F14\u793A\u6587\u6848\u3002\u771F\u5B9E\u73AF\u5883\u7684\u4F9D\u8D56\u5B89\u88C5\u4E0E\u8FD0\u884C\u65B9\u5F0F\uFF0C\u8BF7\u4EE5\u5185\u7F51\u4ED3\u5E93 README \u4E3A\u51C6\u3002" }),
        /* @__PURE__ */ jsx18("ol", { className: "ink m-0 space-y-3 pl-5 text-sm leading-6", children: post.acquire.guide.map((g, i) => /* @__PURE__ */ jsx18("li", { children: g }, i)) }),
        /* @__PURE__ */ jsx18(Alert2, { severity: "info", sx: { mt: 3, borderRadius: "16px" }, children: "\u793E\u533A\u4E0D\u4EE3\u4E3A\u5B89\u88C5\u4E0E\u8FD0\u884C\uFF0C\u8BF7\u5728\u81EA\u5DF1\u7684\u73AF\u5883\u4E2D\u8BC4\u4F30\u540E\u4F7F\u7528\u3002" })
      ] }),
      /* @__PURE__ */ jsx18(DialogActions, { sx: { px: 3, pb: 2.5 }, children: /* @__PURE__ */ jsx18(Button4, { onClick: () => setGuideOpen(false), children: "\u77E5\u9053\u4E86" }) })
    ] })
  ] });
}

// src/pages/PublishPage.jsx
import React19, { useMemo as useMemo3, useState as useState4 } from "react";
import Button5 from "@mui/material/Button";
import TextField3 from "@mui/material/TextField";
import MenuItem from "@mui/material/MenuItem";
import Alert3 from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import ToggleButton2 from "@mui/material/ToggleButton";
import ToggleButtonGroup2 from "@mui/material/ToggleButtonGroup";
import { jsx as jsx19, jsxs as jsxs14 } from "react/jsx-runtime";
var EMPTY_FORM = {
  postType: "skill",
  title: "",
  category: "\u6548\u7387\u5DE5\u5177",
  summary: "",
  body: "",
  link: "",
  zip: "",
  tags: ""
};
function PublishPage() {
  const { state, dispatch, showToast, navigate } = useApp();
  const [form, setForm] = useState4(EMPTY_FORM);
  const [touched, setTouched] = useState4(false);
  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const scanned = useMemo3(
    () => detectSensitiveWords(`${form.title} ${form.summary} ${form.body}`, state.sensitiveWords),
    [form.title, form.summary, form.body, state.sensitiveWords]
  );
  const errors = {
    title: touched && !form.title.trim() ? "\u8BF7\u586B\u5199\u6807\u9898" : "",
    summary: touched && !form.summary.trim() ? "\u8BF7\u586B\u5199\u4E00\u53E5\u8BDD\u7B80\u4ECB" : "",
    body: touched && form.body.trim().length < 20 ? "\u6B63\u6587\u81F3\u5C11\u5199 20 \u4E2A\u5B57\uFF0C\u65B9\u4FBF\u522B\u4EBA\u5224\u65AD\u662F\u5426\u9002\u7528" : ""
  };
  const handleSubmit = () => {
    setTouched(true);
    if (!form.title.trim() || !form.summary.trim() || form.body.trim().length < 20) {
      showToast("\u8FD8\u6709\u5FC5\u586B\u9879\u6CA1\u5199\u5B8C\uFF0C\u8BF7\u68C0\u67E5\u8868\u5355", "error");
      return;
    }
    if (scanned.length > 0) {
      dispatch({ type: "PUBLISH_BLOCKED", words: scanned });
      return;
    }
    const points = form.body.split("\n").map((line) => line.trim()).filter(Boolean).slice(0, 6);
    const post = {
      id: uid("p"),
      type: form.postType,
      title: form.title.trim(),
      category: form.category,
      author: { name: state.user.name, dept: state.user.dept },
      summary: form.summary.trim(),
      points: points.length ? points : [form.body.trim()],
      usage: "\u672C\u6761\u5185\u5BB9\u7531\u6F14\u793A\u8868\u5355\u63D0\u4EA4\u751F\u6210\uFF0C\u83B7\u53D6\u65B9\u5F0F\u4E3A\u5360\u4F4D\u94FE\u63A5\u3002",
      tags: form.tags.split(/[,，\s]+/).map((t) => t.trim()).filter(Boolean).slice(0, 4),
      reads: 0,
      favs: 0,
      rating: 0,
      ratingCount: 0,
      status: "pending-review",
      hot: false,
      createdAt: today(),
      acquire: {
        link: form.link.trim() || "https://gitlab.internal.demo/skill-hub/new-submission",
        zip: form.zip.trim() || "new-submission.zip",
        guide: [
          "\u70B9\u51FB\u300C\u590D\u5236\u94FE\u63A5\u300D\uFF0C\u5728\u5185\u7F51 GitLab \u6253\u5F00\u5BF9\u5E94\u4ED3\u5E93\u3002",
          "\u6309 README \u51C6\u5907\u8FD0\u884C\u73AF\u5883\uFF08\u793E\u533A\u4E0D\u4EE3\u4E3A\u5B89\u88C5\uFF09\u3002",
          "\u6309\u6CE8\u91CA\u4FEE\u6539\u914D\u7F6E\u540E\u5728\u672C\u5730\u8BD5\u8DD1\u3002"
        ]
      }
    };
    dispatch({ type: "PUBLISH_POST", post });
    setForm(EMPTY_FORM);
    setTouched(false);
  };
  const handleSaveDraft = () => {
    dispatch({
      type: "SAVE_DRAFT",
      title: form.title.trim(),
      category: form.category,
      postType: form.postType,
      words: form.body.trim().length
    });
  };
  return /* @__PURE__ */ jsxs14("div", { className: "fade-up flex flex-col gap-5", children: [
    /* @__PURE__ */ jsxs14(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsxs14(Tag, { tone: "gold", children: [
        /* @__PURE__ */ jsx19(IconSpark, { size: 13 }),
        " \u5206\u4EAB\u5373\u6C89\u6DC0"
      ] }),
      /* @__PURE__ */ jsx19("h1", { className: "ink mb-0 mt-3 text-xl font-bold sm:text-2xl", children: "\u53D1\u5E03\u5185\u5BB9" }),
      /* @__PURE__ */ jsx19("p", { className: "sub m-0 mt-2 text-sm leading-6", children: "\u63D0\u4EA4\u540E\u8FDB\u5165\u5F85\u5BA1\u6838\u961F\u5217\uFF0C\u7BA1\u7406\u5458\u901A\u8FC7\u540E\u5BF9\u5168\u5458\u53EF\u89C1\u3002\u5BA1\u6838\u671F\u95F4\u4F60\u53EF\u4EE5\u5728\u300C\u6211\u7684\u53D1\u5E03\u300D\u91CC\u770B\u5230\u5B83\u3002" })
    ] }),
    /* @__PURE__ */ jsxs14(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsx19("p", { className: "ink m-0 mb-3 text-sm font-semibold", children: "\u53D1\u5E03\u7C7B\u578B" }),
      /* @__PURE__ */ jsxs14(
        ToggleButtonGroup2,
        {
          exclusive: true,
          value: form.postType,
          onChange: (_, v) => v && setForm((f) => ({ ...f, postType: v })),
          sx: {
            background: "rgba(255,255,255,0.56)",
            borderRadius: "999px",
            padding: "4px",
            "& .MuiToggleButton-root": {
              border: 0,
              borderRadius: "999px !important",
              px: 3,
              color: "#3D6E7F"
            },
            "& .Mui-selected": {
              background: "rgba(122,174,192,0.28) !important",
              color: "#2F6274 !important",
              fontWeight: 700
            }
          },
          children: [
            /* @__PURE__ */ jsx19(ToggleButton2, { value: "skill", children: "\u{1F6E0} \u6280\u80FD / \u5DE5\u5177" }),
            /* @__PURE__ */ jsx19(ToggleButton2, { value: "experience", children: "\u{1F4DD} \u7ECF\u9A8C / \u65B9\u6CD5" })
          ]
        }
      ),
      /* @__PURE__ */ jsxs14("div", { className: "mt-6 grid grid-cols-1 gap-5 md:grid-cols-2", children: [
        /* @__PURE__ */ jsx19(
          TextField3,
          {
            label: "\u6807\u9898",
            fullWidth: true,
            value: form.title,
            onChange: setField("title"),
            error: Boolean(errors.title),
            helperText: errors.title || "\u4E00\u53E5\u8BDD\u8BF4\u6E05\u8FD9\u662F\u4EC0\u4E48\uFF0C\u522B\u4EBA\u624D\u613F\u610F\u70B9\u5F00"
          }
        ),
        /* @__PURE__ */ jsx19(
          TextField3,
          {
            select: true,
            label: "\u5206\u7C7B",
            fullWidth: true,
            value: form.category,
            onChange: setField("category"),
            helperText: "\u9009\u4E00\u4E2A\u6700\u8D34\u8FD1\u7684\u5206\u7C7B\uFF0C\u65B9\u4FBF\u88AB\u641C\u5230",
            children: CATEGORIES.map((c) => /* @__PURE__ */ jsx19(MenuItem, { value: c, children: c }, c))
          }
        )
      ] }),
      /* @__PURE__ */ jsx19("div", { className: "mt-5", children: /* @__PURE__ */ jsx19(
        TextField3,
        {
          label: "\u4E00\u53E5\u8BDD\u7B80\u4ECB",
          fullWidth: true,
          value: form.summary,
          onChange: setField("summary"),
          error: Boolean(errors.summary),
          helperText: errors.summary || "\u4F1A\u5C55\u793A\u5728\u5361\u7247\u4E0A\uFF0C\u63A7\u5236\u5728 40 \u5B57\u4EE5\u5185\u6548\u679C\u6700\u597D"
        }
      ) }),
      /* @__PURE__ */ jsx19("div", { className: "mt-5", children: /* @__PURE__ */ jsx19(
        TextField3,
        {
          label: "\u6B63\u6587",
          fullWidth: true,
          multiline: true,
          minRows: 7,
          value: form.body,
          onChange: setField("body"),
          error: Boolean(errors.body),
          helperText: errors.body || "\u6BCF\u884C\u4E00\u4E2A\u8981\u70B9\uFF0C\u63D0\u4EA4\u540E\u4F1A\u81EA\u52A8\u6574\u7406\u6210\u7F16\u53F7\u5217\u8868"
        }
      ) }),
      /* @__PURE__ */ jsxs14("div", { className: "mt-5 grid grid-cols-1 gap-5 md:grid-cols-2", children: [
        /* @__PURE__ */ jsx19(
          TextField3,
          {
            label: "\u83B7\u53D6\u65B9\u5F0F \xB7 \u4ED3\u5E93\u94FE\u63A5",
            fullWidth: true,
            value: form.link,
            onChange: setField("link"),
            helperText: "\u7559\u7A7A\u5219\u4F7F\u7528\u6F14\u793A\u5360\u4F4D\u94FE\u63A5"
          }
        ),
        /* @__PURE__ */ jsx19(
          TextField3,
          {
            label: "\u83B7\u53D6\u65B9\u5F0F \xB7 ZIP \u5305\u540D",
            fullWidth: true,
            value: form.zip,
            onChange: setField("zip"),
            helperText: "\u4EC5\u4F5C\u5C55\u793A\uFF0C\u4E0D\u4EA7\u751F\u771F\u5B9E\u6587\u4EF6"
          }
        )
      ] }),
      /* @__PURE__ */ jsx19("div", { className: "mt-5", children: /* @__PURE__ */ jsx19(
        TextField3,
        {
          label: "\u6807\u7B7E",
          fullWidth: true,
          value: form.tags,
          onChange: setField("tags"),
          helperText: "\u7528\u7A7A\u683C\u6216\u9017\u53F7\u5206\u9694\uFF0C\u6700\u591A 4 \u4E2A"
        }
      ) })
    ] }),
    /* @__PURE__ */ jsxs14(GlassPanel, { radius: 24, className: "p-5 sm:p-6", children: [
      /* @__PURE__ */ jsxs14("div", { className: "mb-3 flex items-center gap-2", children: [
        /* @__PURE__ */ jsx19("span", { style: { color: "#3D6E7F", display: "flex" }, children: /* @__PURE__ */ jsx19(IconShield, { size: 18 }) }),
        /* @__PURE__ */ jsx19("p", { className: "ink m-0 text-sm font-semibold", children: "\u654F\u611F\u8BCD\u81EA\u52A8\u68C0\u6D4B\uFF08\u5B9E\u65F6\uFF09" })
      ] }),
      scanned.length > 0 ? /* @__PURE__ */ jsxs14(Alert3, { severity: "error", sx: { borderRadius: "16px" }, children: [
        /* @__PURE__ */ jsxs14(AlertTitle, { sx: { fontWeight: 700 }, children: [
          "\u68C0\u6D4B\u5230 ",
          scanned.length,
          " \u4E2A\u654F\u611F\u8BCD\uFF0C\u63D0\u4EA4\u5C06\u88AB\u62E6\u622A"
        ] }),
        /* @__PURE__ */ jsx19("div", { className: "mt-1.5 flex flex-wrap gap-2", children: scanned.map((w) => /* @__PURE__ */ jsx19(Tag, { tone: "danger", size: "xs", children: w }, w)) }),
        /* @__PURE__ */ jsx19("p", { className: "m-0 mt-2 text-[13px] leading-6", children: "\u8BF7\u5220\u9664\u6216\u6539\u5199\u4E0A\u8FF0\u8868\u8FF0\u540E\u518D\u63D0\u4EA4\u3002\u8BCD\u5E93\u7531\u7BA1\u7406\u5458\u5728\u540E\u53F0\u7EF4\u62A4\u3002" })
      ] }) : /* @__PURE__ */ jsxs14(Alert3, { severity: "success", sx: { borderRadius: "16px" }, children: [
        "\u5F53\u524D\u5185\u5BB9\u672A\u547D\u4E2D\u654F\u611F\u8BCD\u5E93\uFF08\u5171 ",
        state.sensitiveWords.length,
        " \u4E2A\u8BCD\u6761\uFF09\u3002"
      ] }),
      /* @__PURE__ */ jsx19("p", { className: "sub m-0 mt-3 text-xs leading-5", children: "\u8BD5\u8BD5\u5728\u6B63\u6587\u91CC\u8F93\u5165\u300C\u5185\u90E8\u673A\u5BC6\u300D\u300C\u5916\u6CC4\u300D\u300C\u7834\u89E3\u300D\u7B49\u8BCD\uFF0C\u53EF\u4EE5\u770B\u5230\u62E6\u622A\u6548\u679C\u3002" })
    ] }),
    /* @__PURE__ */ jsxs14("div", { className: "flex flex-wrap gap-3 pb-2", children: [
      /* @__PURE__ */ jsx19(Button5, { variant: "contained", color: "primary", size: "large", onClick: handleSubmit, children: "\u63D0\u4EA4\u5BA1\u6838" }),
      /* @__PURE__ */ jsx19(Button5, { variant: "outlined", color: "primary", size: "large", onClick: handleSaveDraft, children: "\u5B58\u4E3A\u8349\u7A3F" }),
      /* @__PURE__ */ jsx19(
        Button5,
        {
          size: "large",
          sx: { color: "#3D6E7F" },
          onClick: () => {
            setForm(EMPTY_FORM);
            setTouched(false);
            showToast("\u8868\u5355\u5DF2\u6E05\u7A7A", "info");
          },
          children: "\u6E05\u7A7A"
        }
      ),
      /* @__PURE__ */ jsx19(Button5, { size: "large", sx: { color: "#3D6E7F" }, onClick: () => navigate("profile"), children: "\u53BB\u770B\u6211\u7684\u53D1\u5E03" })
    ] })
  ] });
}

// src/pages/ProfilePage.jsx
import React20, { useState as useState5 } from "react";
import Tabs from "@mui/material/Tabs";
import Tab from "@mui/material/Tab";
import Button6 from "@mui/material/Button";
import Switch from "@mui/material/Switch";
import FormControlLabel from "@mui/material/FormControlLabel";
import { jsx as jsx20, jsxs as jsxs15 } from "react/jsx-runtime";
var TABS2 = [
  { key: "posts", label: "\u6211\u7684\u53D1\u5E03" },
  { key: "favorites", label: "\u6536\u85CF" },
  { key: "reviews", label: "\u8BC4\u4EF7" },
  { key: "ratings", label: "\u8BC4\u5206" },
  { key: "drafts", label: "\u8349\u7A3F" },
  { key: "withdrawn", label: "\u5DF2\u64A4\u56DE" }
];
function ProfilePage() {
  const { state, dispatch, navigate, openPost, setRole } = useApp();
  const [tab, setTab] = useState5("posts");
  const loading = useSimulatedLoading(480, `profile-${tab}`);
  const me = state.user;
  const myPosts = state.posts.filter((p) => p.author.name === me.name && p.status !== "removed");
  const withdrawn = state.posts.filter((p) => p.author.name === me.name && p.status === "removed");
  const favoritePosts = state.favorites.map((id) => state.posts.find((p) => p.id === id)).filter(Boolean);
  const ratedPosts = Object.keys(state.ratings).map((id) => ({ post: state.posts.find((p) => p.id === id), value: state.ratings[id] })).filter((x) => x.post);
  const commentCount = (id) => (state.comments[id] || []).length;
  const counts = {
    posts: myPosts.length,
    favorites: favoritePosts.length,
    reviews: state.reviews.length,
    ratings: ratedPosts.length,
    drafts: state.drafts.length,
    withdrawn: withdrawn.length
  };
  const renderPostGrid = (list, withActions = false) => /* @__PURE__ */ jsx20("div", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3", children: list.map((p) => /* @__PURE__ */ jsxs15("div", { className: "flex flex-col gap-2", children: [
    /* @__PURE__ */ jsx20(
      PostCard,
      {
        post: p,
        onOpen: openPost,
        commentCount: commentCount(p.id),
        favorited: state.favorites.includes(p.id)
      }
    ),
    withActions ? /* @__PURE__ */ jsxs15("div", { className: "flex flex-wrap gap-2", children: [
      p.status === "normal" || p.status === "pending-review" ? /* @__PURE__ */ jsx20(
        Button6,
        {
          size: "small",
          variant: "outlined",
          color: "primary",
          onClick: () => dispatch({ type: "WITHDRAW_POST", postId: p.id }),
          children: "\u64A4\u56DE"
        }
      ) : null,
      p.status === "rejected" || p.status === "taken-down" ? /* @__PURE__ */ jsx20(
        Button6,
        {
          size: "small",
          variant: "outlined",
          color: "primary",
          onClick: () => dispatch({ type: "REPUBLISH_POST", postId: p.id }),
          children: "\u6574\u6539\u540E\u91CD\u65B0\u63D0\u4EA4"
        }
      ) : null
    ] }) : null
  ] }, p.id)) });
  const renderTabContent = () => {
    if (loading) return /* @__PURE__ */ jsx20(SkeletonCardGrid, { count: 3 });
    if (tab === "posts") {
      return myPosts.length ? renderPostGrid(myPosts, true) : /* @__PURE__ */ jsx20(
        EmptyState,
        {
          icon: "\u{1F4EE}",
          title: "\u4F60\u8FD8\u6CA1\u6709\u53D1\u5E03\u8FC7\u5185\u5BB9",
          desc: "\u628A\u624B\u5934\u90A3\u4E2A\u7528\u4E86\u5F88\u4E45\u7684\u5C0F\u811A\u672C\u5206\u4EAB\u51FA\u6765\uFF0C\u53EF\u80FD\u5C31\u5E2E\u5230\u4E86\u9694\u58C1\u90E8\u95E8\u3002",
          actionText: "\u53BB\u53D1\u5E03",
          onAction: () => navigate("publish")
        }
      );
    }
    if (tab === "favorites") {
      return favoritePosts.length ? renderPostGrid(favoritePosts) : /* @__PURE__ */ jsx20(
        EmptyState,
        {
          icon: "\u{1F516}",
          title: "\u6536\u85CF\u5939\u8FD8\u662F\u7A7A\u7684",
          desc: "\u5728\u8BE6\u60C5\u9875\u70B9\u4E00\u4E0B\u300C\u6536\u85CF\u300D\uFF0C\u4E4B\u540E\u5C31\u80FD\u5728\u8FD9\u91CC\u5FEB\u901F\u627E\u56DE\u3002\u8FD9\u662F\u5178\u578B\u7684\u7A7A\u6570\u636E\u72B6\u6001\u3002",
          actionText: "\u53BB\u53D1\u73B0\u9875\u901B\u901B",
          onAction: () => navigate("discover")
        }
      );
    }
    if (tab === "reviews") {
      return state.reviews.length ? /* @__PURE__ */ jsx20("div", { className: "flex flex-col gap-3", children: state.reviews.map((r) => /* @__PURE__ */ jsxs15(GlassPanel, { radius: 20, className: "p-4 sm:p-5", children: [
        /* @__PURE__ */ jsxs15("div", { className: "flex flex-wrap items-center gap-2", children: [
          /* @__PURE__ */ jsx20("span", { className: "ink text-sm font-semibold", children: r.postTitle }),
          r.rating ? /* @__PURE__ */ jsxs15("span", { className: "flex items-center gap-1 text-[12px]", style: { color: "#B08337" }, children: [
            /* @__PURE__ */ jsx20(IconStar, { size: 13, filled: true }),
            " ",
            r.rating
          ] }) : null,
          /* @__PURE__ */ jsx20("span", { className: "sub ml-auto text-[11px]", children: r.at })
        ] }),
        /* @__PURE__ */ jsx20("p", { className: "sub mb-0 mt-2 text-sm leading-6", children: r.content }),
        /* @__PURE__ */ jsx20(
          Button6,
          {
            size: "small",
            endIcon: /* @__PURE__ */ jsx20(IconArrowRight, { size: 15 }),
            sx: { mt: 1, color: "#3D6E7F" },
            onClick: () => openPost(r.postId),
            children: "\u67E5\u770B\u539F\u6587"
          }
        )
      ] }, r.id)) }) : /* @__PURE__ */ jsx20(EmptyState, { icon: "\u{1F4AC}", title: "\u8FD8\u6CA1\u6709\u5199\u8FC7\u8BC4\u4EF7", desc: "\u7528\u5B8C\u987A\u624B\u5199\u4E00\u53E5\uFF0C\u4F5C\u8005\u4F1A\u5F88\u53D7\u7528\u3002" });
    }
    if (tab === "ratings") {
      return ratedPosts.length ? /* @__PURE__ */ jsx20("div", { className: "flex flex-col gap-3", children: ratedPosts.map(({ post, value }) => /* @__PURE__ */ jsxs15(GlassPanel, { radius: 20, className: "flex flex-wrap items-center gap-3 p-4 sm:p-5", children: [
        /* @__PURE__ */ jsxs15("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsx20("p", { className: "ink m-0 truncate text-sm font-semibold", children: post.title }),
          /* @__PURE__ */ jsxs15("p", { className: "sub m-0 mt-1 text-xs", children: [
            post.category,
            " \xB7 ",
            post.author.dept,
            "-",
            post.author.name
          ] })
        ] }),
        /* @__PURE__ */ jsx20(RatingStars, { value, readOnly: true, size: 17 }),
        /* @__PURE__ */ jsxs15("span", { className: "sub text-sm", children: [
          "\u4F60\u7ED9\u4E86 ",
          value,
          " \u661F"
        ] }),
        /* @__PURE__ */ jsx20(Button6, { size: "small", sx: { color: "#3D6E7F" }, onClick: () => openPost(post.id), children: "\u67E5\u770B" })
      ] }, post.id)) }) : /* @__PURE__ */ jsx20(EmptyState, { icon: "\u2B50", title: "\u8FD8\u6CA1\u6709\u7ED9\u4EFB\u4F55\u5185\u5BB9\u6253\u5206", desc: "\u6253\u5206\u4F1A\u5F71\u54CD\u793E\u533A\u6392\u5E8F\uFF0C\u662F\u6700\u8F7B\u91CF\u7684\u8D21\u732E\u65B9\u5F0F\u3002" });
    }
    if (tab === "drafts") {
      return state.drafts.length ? /* @__PURE__ */ jsx20("div", { className: "flex flex-col gap-3", children: state.drafts.map((d) => /* @__PURE__ */ jsxs15(GlassPanel, { radius: 20, className: "flex flex-wrap items-center gap-3 p-4 sm:p-5", children: [
        /* @__PURE__ */ jsxs15("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsxs15("div", { className: "flex flex-wrap items-center gap-2", children: [
            /* @__PURE__ */ jsx20("p", { className: "ink m-0 text-sm font-semibold", children: d.title }),
            /* @__PURE__ */ jsx20(Tag, { tone: "muted", size: "xs", children: d.type === "skill" ? "\u6280\u80FD" : "\u7ECF\u9A8C" }),
            /* @__PURE__ */ jsx20(Tag, { tone: "cyan", size: "xs", children: d.category })
          ] }),
          /* @__PURE__ */ jsxs15("p", { className: "sub m-0 mt-1 text-xs", children: [
            d.words,
            " \u5B57 \xB7 \u66F4\u65B0\u4E8E ",
            d.updatedAt
          ] })
        ] }),
        /* @__PURE__ */ jsx20(Button6, { size: "small", variant: "outlined", color: "primary", onClick: () => navigate("publish"), children: "\u7EE7\u7EED\u5199" }),
        /* @__PURE__ */ jsx20(
          Button6,
          {
            size: "small",
            sx: { color: "#96382A" },
            onClick: () => dispatch({ type: "DELETE_DRAFT", draftId: d.id }),
            children: "\u5220\u9664"
          }
        )
      ] }, d.id)) }) : /* @__PURE__ */ jsx20(EmptyState, { icon: "\u{1F4DD}", title: "\u6CA1\u6709\u8349\u7A3F", desc: "\u53D1\u5E03\u9875\u70B9\u300C\u5B58\u4E3A\u8349\u7A3F\u300D\uFF0C\u5199\u4E00\u534A\u4E5F\u4E0D\u4F1A\u4E22\u3002" });
    }
    return withdrawn.length ? renderPostGrid(withdrawn, true) : /* @__PURE__ */ jsx20(EmptyState, { icon: "\u21A9\uFE0F", title: "\u6CA1\u6709\u5DF2\u64A4\u56DE\u7684\u5185\u5BB9", desc: "\u64A4\u56DE\u540E\u7684\u5185\u5BB9\u4F1A\u4FDD\u7559\u5728\u8FD9\u91CC\uFF0C\u968F\u65F6\u53EF\u4EE5\u91CD\u65B0\u63D0\u4EA4\u3002" });
  };
  return /* @__PURE__ */ jsxs15("div", { className: "fade-up flex flex-col gap-5", children: [
    /* @__PURE__ */ jsxs15(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsxs15("div", { className: "flex flex-wrap items-center gap-4", children: [
        /* @__PURE__ */ jsx20(
          "div",
          {
            className: "flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold text-white",
            style: { background: "linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)" },
            children: me.name.slice(0, 1)
          }
        ),
        /* @__PURE__ */ jsxs15("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsxs15("div", { className: "flex flex-wrap items-center gap-2", children: [
            /* @__PURE__ */ jsx20("h1", { className: "ink m-0 text-xl font-bold", children: me.name }),
            /* @__PURE__ */ jsx20(Tag, { tone: "cyan", size: "xs", children: me.dept }),
            /* @__PURE__ */ jsx20(Tag, { tone: state.auth.role === "admin" ? "gold" : "muted", size: "xs", children: state.auth.role === "admin" ? "\u7BA1\u7406\u5458" : "\u666E\u901A\u7528\u6237" })
          ] }),
          /* @__PURE__ */ jsxs15("p", { className: "sub m-0 mt-1.5 text-sm", children: [
            me.title,
            " \xB7 \u52A0\u5165\u793E\u533A\u4E8E ",
            me.joinedAt
          ] })
        ] }),
        /* @__PURE__ */ jsx20(
          FormControlLabel,
          {
            control: /* @__PURE__ */ jsx20(
              Switch,
              {
                checked: state.auth.role === "admin",
                onChange: (e) => setRole(e.target.checked ? "admin" : "user")
              }
            ),
            label: /* @__PURE__ */ jsx20("span", { className: "sub text-sm", children: "\u7BA1\u7406\u5458\u8EAB\u4EFD\uFF08\u6F14\u793A\u5F00\u5173\uFF09" })
          }
        )
      ] }),
      /* @__PURE__ */ jsx20("div", { className: "mt-6 grid grid-cols-3 gap-3 sm:grid-cols-6", children: TABS2.map((t) => /* @__PURE__ */ jsxs15(
        "button",
        {
          type: "button",
          onClick: () => setTab(t.key),
          className: "cursor-pointer rounded-m16 border-0 px-2 py-3 text-center transition-all",
          style: {
            background: tab === t.key ? "rgba(122,174,192,0.22)" : "rgba(255,255,255,0.55)",
            boxShadow: tab === t.key ? "inset 0 0 0 1px rgba(122,174,192,0.5)" : "inset 0 0 0 1px rgba(255,255,255,0.6)"
          },
          children: [
            /* @__PURE__ */ jsx20("p", { className: "ink m-0 text-lg font-bold", children: counts[t.key] }),
            /* @__PURE__ */ jsx20("p", { className: "sub m-0 mt-0.5 text-[11px]", children: t.label })
          ]
        },
        t.key
      )) })
    ] }),
    /* @__PURE__ */ jsxs15(GlassPanel, { radius: 28, className: "p-5 sm:p-6", children: [
      /* @__PURE__ */ jsx20(
        Tabs,
        {
          value: tab,
          onChange: (_, v) => setTab(v),
          variant: "scrollable",
          scrollButtons: "auto",
          sx: {
            mb: 3,
            "& .MuiTabs-indicator": { backgroundColor: "#7AAEC0", height: 3, borderRadius: 3 },
            "& .MuiTab-root": { color: "#3D6E7F" },
            "& .Mui-selected": { color: "#2F6274 !important" }
          },
          children: TABS2.map((t) => /* @__PURE__ */ jsx20(Tab, { value: t.key, label: `${t.label}\uFF08${counts[t.key]}\uFF09` }, t.key))
        }
      ),
      renderTabContent()
    ] }),
    /* @__PURE__ */ jsxs15(GlassPanel, { radius: 24, className: "p-5 sm:p-6", children: [
      /* @__PURE__ */ jsx20("p", { className: "ink m-0 mb-3 text-sm font-semibold", children: "\u5185\u5BB9\u72B6\u6001\u8BF4\u660E" }),
      /* @__PURE__ */ jsx20("div", { className: "flex flex-wrap gap-2.5", children: ["normal", "pending-review", "rejected", "removed", "taken-down"].map((s) => /* @__PURE__ */ jsx20(
        "div",
        {
          className: "flex items-center gap-2 rounded-full px-3 py-1.5",
          style: { background: "rgba(255,255,255,0.55)" },
          children: /* @__PURE__ */ jsx20(StatusChip, { status: s, size: "xs" })
        },
        s
      )) })
    ] })
  ] });
}

// src/pages/AdminPage.jsx
import React21, { useState as useState6 } from "react";
import Tabs2 from "@mui/material/Tabs";
import Tab2 from "@mui/material/Tab";
import Button7 from "@mui/material/Button";
import TextField4 from "@mui/material/TextField";
import Chip from "@mui/material/Chip";
import Alert4 from "@mui/material/Alert";
import Dialog3 from "@mui/material/Dialog";
import DialogTitle3 from "@mui/material/DialogTitle";
import DialogContent3 from "@mui/material/DialogContent";
import DialogActions2 from "@mui/material/DialogActions";
import { Fragment as Fragment2, jsx as jsx21, jsxs as jsxs16 } from "react/jsx-runtime";
var QUEUE_FILTERS = [
  { key: "pending-review", label: "\u5F85\u5BA1" },
  { key: "approved", label: "\u5DF2\u901A\u8FC7" },
  { key: "rejected", label: "\u5DF2\u62D2\u7EDD" },
  { key: "taken-down", label: "\u5DF2\u4E0B\u67B6" }
];
function PostRow({ post, children }) {
  return /* @__PURE__ */ jsxs16(
    "div",
    {
      className: "flex flex-wrap items-start gap-3 rounded-m20 p-4",
      style: { background: "rgba(255,255,255,0.58)", border: "1px solid rgba(255,255,255,0.6)" },
      children: [
        /* @__PURE__ */ jsxs16("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-center gap-2", children: [
            /* @__PURE__ */ jsx21("p", { className: "ink m-0 text-sm font-semibold", children: post.title }),
            /* @__PURE__ */ jsx21(StatusChip, { status: post.status, size: "xs" }),
            /* @__PURE__ */ jsx21(Tag, { tone: "cyan", size: "xs", children: post.category }),
            /* @__PURE__ */ jsx21(Tag, { tone: "muted", size: "xs", children: post.type === "skill" ? "\u6280\u80FD" : "\u7ECF\u9A8C" })
          ] }),
          /* @__PURE__ */ jsxs16("p", { className: "sub m-0 mt-1.5 text-xs", children: [
            post.author.dept,
            "-",
            post.author.name,
            " \xB7 \u63D0\u4EA4\u4E8E ",
            post.createdAt
          ] }),
          /* @__PURE__ */ jsx21("p", { className: "sub m-0 mt-2 line-clamp-2 text-[13px] leading-6", children: post.summary }),
          post.rejectReason ? /* @__PURE__ */ jsxs16("p", { className: "m-0 mt-2 text-[12px]", style: { color: "#96382A" }, children: [
            "\u5904\u7406\u8BF4\u660E\uFF1A",
            post.rejectReason
          ] }) : null
        ] }),
        /* @__PURE__ */ jsx21("div", { className: "flex shrink-0 flex-wrap gap-2", children })
      ]
    }
  );
}
function AdminPage() {
  const { state, dispatch, navigate, setRole, openPost } = useApp();
  const [tab, setTab] = useState6("queue");
  const [queueFilter, setQueueFilter] = useState6("pending-review");
  const [newWord, setNewWord] = useState6("");
  const [rejectTarget, setRejectTarget] = useState6(null);
  const [rejectReason, setRejectReason] = useState6("");
  const loading = useSimulatedLoading(460, `admin-${tab}-${queueFilter}`);
  const isAdmin = state.auth.role === "admin";
  if (!isAdmin) {
    return /* @__PURE__ */ jsx21(GlassPanel, { radius: 28, className: "fade-up p-6 sm:p-8", children: /* @__PURE__ */ jsxs16("div", { className: "flex flex-col items-center gap-4 py-8 text-center", children: [
      /* @__PURE__ */ jsx21(
        "span",
        {
          className: "flex h-16 w-16 items-center justify-center rounded-full",
          style: { background: "rgba(240,194,138,0.24)", color: "#8A5F22" },
          children: /* @__PURE__ */ jsx21(IconShield, { size: 30 })
        }
      ),
      /* @__PURE__ */ jsx21("h1", { className: "ink m-0 text-xl font-bold", children: "\u4F60\u6CA1\u6709\u7BA1\u7406\u540E\u53F0\u7684\u8BBF\u95EE\u6743\u9650" }),
      /* @__PURE__ */ jsx21("p", { className: "sub m-0 max-w-md text-sm leading-6", children: "\u5F53\u524D\u8EAB\u4EFD\u4E3A\u300C\u666E\u901A\u7528\u6237\u300D\u3002\u7BA1\u7406\u540E\u53F0\u4EC5\u5BF9\u793E\u533A\u7BA1\u7406\u5458\u5F00\u653E\uFF0C\u8FD9\u91CC\u6F14\u793A\u7684\u662F\u6743\u9650\u5DEE\u5F02\u6001\u3002" }),
      /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap justify-center gap-3", children: [
        /* @__PURE__ */ jsx21(Button7, { variant: "contained", color: "primary", onClick: () => setRole("admin"), children: "\u5207\u6362\u4E3A\u7BA1\u7406\u5458\uFF08\u6F14\u793A\uFF09" }),
        /* @__PURE__ */ jsx21(Button7, { variant: "outlined", color: "primary", onClick: () => navigate("home"), children: "\u8FD4\u56DE\u9996\u9875" })
      ] })
    ] }) });
  }
  const queueList = state.posts.filter((p) => {
    if (queueFilter === "pending-review") return p.status === "pending-review";
    if (queueFilter === "approved") return p.reviewResult === "approved" && p.status === "normal";
    if (queueFilter === "rejected") return p.status === "rejected";
    return p.status === "taken-down";
  });
  const counts = {
    "pending-review": state.posts.filter((p) => p.status === "pending-review").length,
    approved: state.posts.filter((p) => p.reviewResult === "approved" && p.status === "normal").length,
    rejected: state.posts.filter((p) => p.status === "rejected").length,
    "taken-down": state.posts.filter((p) => p.status === "taken-down").length
  };
  const unread = state.notifications.filter((n) => n.unread).length;
  const confirmReject = () => {
    if (!rejectTarget) return;
    dispatch({
      type: "MODERATE",
      postId: rejectTarget.id,
      action: "reject",
      reason: rejectReason.trim() || "\u5185\u5BB9\u4E0D\u7B26\u5408\u793E\u533A\u89C4\u8303\u3002"
    });
    setRejectTarget(null);
    setRejectReason("");
  };
  return /* @__PURE__ */ jsxs16("div", { className: "fade-up flex flex-col gap-5", children: [
    /* @__PURE__ */ jsxs16(GlassPanel, { radius: 28, className: "p-6 sm:p-8", children: [
      /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-center gap-3", children: [
        /* @__PURE__ */ jsx21(
          "span",
          {
            className: "flex h-12 w-12 items-center justify-center rounded-m16",
            style: { background: "rgba(122,174,192,0.2)", color: "#2F6274" },
            children: /* @__PURE__ */ jsx21(IconShield, { size: 24 })
          }
        ),
        /* @__PURE__ */ jsxs16("div", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsx21("h1", { className: "ink m-0 text-xl font-bold sm:text-2xl", children: "\u7BA1\u7406\u540E\u53F0" }),
          /* @__PURE__ */ jsxs16("p", { className: "sub m-0 mt-1.5 text-sm", children: [
            "\u5F53\u524D\u8EAB\u4EFD\uFF1A",
            state.user.name,
            " \xB7 \u793E\u533A\u7BA1\u7406\u5458\uFF08\u6F14\u793A\u6388\u4E88\uFF09\u3002\u6240\u6709\u64CD\u4F5C\u4EC5\u6539\u53D8\u672C\u5730\u72B6\u6001\u3002"
          ] })
        ] }),
        /* @__PURE__ */ jsx21(Button7, { variant: "outlined", color: "primary", onClick: () => setRole("user"), children: "\u5207\u56DE\u666E\u901A\u7528\u6237" })
      ] }),
      /* @__PURE__ */ jsx21("div", { className: "mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4", children: QUEUE_FILTERS.map((f) => /* @__PURE__ */ jsxs16(
        "div",
        {
          className: "rounded-m16 px-4 py-3",
          style: { background: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.6)" },
          children: [
            /* @__PURE__ */ jsx21("p", { className: "ink m-0 text-xl font-bold", children: counts[f.key] }),
            /* @__PURE__ */ jsx21("p", { className: "sub m-0 mt-0.5 text-xs", children: f.label })
          ]
        },
        f.key
      )) })
    ] }),
    /* @__PURE__ */ jsxs16(GlassPanel, { radius: 28, className: "p-5 sm:p-6", children: [
      /* @__PURE__ */ jsxs16(
        Tabs2,
        {
          value: tab,
          onChange: (_, v) => setTab(v),
          variant: "scrollable",
          scrollButtons: "auto",
          sx: {
            mb: 3,
            "& .MuiTabs-indicator": { backgroundColor: "#7AAEC0", height: 3, borderRadius: 3 },
            "& .MuiTab-root": { color: "#3D6E7F" },
            "& .Mui-selected": { color: "#2F6274 !important" }
          },
          children: [
            /* @__PURE__ */ jsx21(Tab2, { value: "queue", label: `\u5BA1\u6838\u961F\u5217\uFF08${counts["pending-review"]}\uFF09` }),
            /* @__PURE__ */ jsx21(Tab2, { value: "words", label: `\u654F\u611F\u8BCD\u5E93\uFF08${state.sensitiveWords.length}\uFF09` }),
            /* @__PURE__ */ jsx21(Tab2, { value: "audit", label: `\u5BA1\u8BA1\u65E5\u5FD7\uFF08${state.auditLog.length}\uFF09` }),
            /* @__PURE__ */ jsx21(Tab2, { value: "notice", label: `\u901A\u77E5\uFF08${unread}\uFF09` })
          ]
        }
      ),
      loading ? /* @__PURE__ */ jsx21(InlineSpinner, { text: "\u6B63\u5728\u52A0\u8F7D\u540E\u53F0\u6570\u636E\u2026" }) : tab === "queue" ? /* @__PURE__ */ jsxs16("div", { className: "flex flex-col gap-4", children: [
        /* @__PURE__ */ jsx21("div", { className: "flex flex-wrap gap-2", children: QUEUE_FILTERS.map((f) => {
          const active = queueFilter === f.key;
          return /* @__PURE__ */ jsxs16(
            "button",
            {
              type: "button",
              onClick: () => setQueueFilter(f.key),
              className: "cursor-pointer rounded-full border-0 px-3.5 py-1.5 text-[13px] transition-all",
              style: {
                background: active ? "rgba(122,174,192,0.26)" : "rgba(255,255,255,0.56)",
                color: active ? "#2F6274" : "#3D6E7F",
                fontWeight: active ? 700 : 500,
                boxShadow: active ? "inset 0 0 0 1px rgba(122,174,192,0.55)" : "inset 0 0 0 1px rgba(255,255,255,0.6)"
              },
              children: [
                f.label,
                " ",
                counts[f.key]
              ]
            },
            f.key
          );
        }) }),
        queueList.length === 0 ? /* @__PURE__ */ jsx21(
          EmptyState,
          {
            compact: true,
            icon: "\u2705",
            title: queueFilter === "pending-review" ? "\u5F85\u5BA1\u961F\u5217\u5DF2\u6E05\u7A7A" : "\u8BE5\u5206\u7EC4\u4E0B\u6CA1\u6709\u5185\u5BB9",
            desc: queueFilter === "pending-review" ? "\u6240\u6709\u63D0\u4EA4\u90FD\u5904\u7406\u5B8C\u4E86\u3002\u53EF\u4EE5\u53BB\u53D1\u5E03\u9875\u63D0\u4EA4\u4E00\u6761\u65B0\u5185\u5BB9\uFF0C\u518D\u56DE\u6765\u4F53\u9A8C\u5BA1\u6838\u6D41\u7A0B\u3002" : "\u5207\u6362\u4E0A\u65B9\u5206\u7EC4\u67E5\u770B\u5176\u5B83\u72B6\u6001\u7684\u5185\u5BB9\u3002"
          }
        ) : /* @__PURE__ */ jsx21("div", { className: "flex flex-col gap-3", children: queueList.map((p) => /* @__PURE__ */ jsxs16(PostRow, { post: p, children: [
          /* @__PURE__ */ jsx21(Button7, { size: "small", sx: { color: "#3D6E7F" }, onClick: () => openPost(p.id), children: "\u67E5\u770B" }),
          p.status === "pending-review" ? /* @__PURE__ */ jsxs16(Fragment2, { children: [
            /* @__PURE__ */ jsx21(
              Button7,
              {
                size: "small",
                variant: "contained",
                color: "primary",
                startIcon: /* @__PURE__ */ jsx21(IconCheck, { size: 16 }),
                onClick: () => dispatch({ type: "MODERATE", postId: p.id, action: "approve" }),
                children: "\u901A\u8FC7"
              }
            ),
            /* @__PURE__ */ jsx21(
              Button7,
              {
                size: "small",
                variant: "outlined",
                color: "error",
                startIcon: /* @__PURE__ */ jsx21(IconClose, { size: 16 }),
                onClick: () => {
                  setRejectTarget(p);
                  setRejectReason("");
                },
                children: "\u62D2\u7EDD"
              }
            )
          ] }) : null,
          p.status === "normal" ? /* @__PURE__ */ jsx21(
            Button7,
            {
              size: "small",
              variant: "outlined",
              color: "error",
              onClick: () => dispatch({
                type: "MODERATE",
                postId: p.id,
                action: "takedown",
                reason: "\u7BA1\u7406\u5458\u5728\u5185\u5BB9\u7BA1\u7406\u4E2D\u6267\u884C\u4E0B\u67B6"
              }),
              children: "\u4E0B\u67B6"
            }
          ) : null,
          p.status === "taken-down" || p.status === "rejected" ? /* @__PURE__ */ jsx21(
            Button7,
            {
              size: "small",
              variant: "outlined",
              color: "primary",
              onClick: () => dispatch({
                type: "MODERATE",
                postId: p.id,
                action: "approve",
                reason: "\u7BA1\u7406\u5458\u590D\u6838\u540E\u6062\u590D\u4E0A\u67B6"
              }),
              children: "\u6062\u590D\u4E0A\u67B6"
            }
          ) : null
        ] }, p.id)) })
      ] }) : tab === "words" ? /* @__PURE__ */ jsxs16("div", { className: "flex flex-col gap-4", children: [
        /* @__PURE__ */ jsx21(Alert4, { severity: "info", sx: { borderRadius: "16px" }, children: "\u53D1\u5E03\u9875\u4F1A\u7528\u8FD9\u4EFD\u8BCD\u5E93\u505A\u5B9E\u65F6\u68C0\u6D4B\uFF0C\u547D\u4E2D\u5373\u62E6\u622A\u63D0\u4EA4\u3002\u6F14\u793A\u6001\u4E0B\u4FEE\u6539\u7ACB\u5373\u751F\u6548\u3002" }),
        /* @__PURE__ */ jsx21("div", { className: "flex flex-wrap gap-2", children: state.sensitiveWords.map((w) => /* @__PURE__ */ jsx21(
          Chip,
          {
            label: w,
            onDelete: () => dispatch({ type: "REMOVE_SENSITIVE_WORD", word: w }),
            sx: {
              background: "rgba(210,112,95,0.14)",
              color: "#96382A",
              border: "1px solid rgba(210,112,95,0.36)"
            }
          },
          w
        )) }),
        /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-center gap-3", children: [
          /* @__PURE__ */ jsx21(
            TextField4,
            {
              size: "small",
              placeholder: "\u8F93\u5165\u8981\u65B0\u589E\u7684\u654F\u611F\u8BCD",
              value: newWord,
              onChange: (e) => setNewWord(e.target.value),
              sx: { minWidth: 240 }
            }
          ),
          /* @__PURE__ */ jsx21(
            Button7,
            {
              variant: "contained",
              color: "primary",
              onClick: () => {
                dispatch({ type: "ADD_SENSITIVE_WORD", word: newWord });
                setNewWord("");
              },
              children: "\u65B0\u589E\u8BCD\u6761"
            }
          )
        ] })
      ] }) : tab === "audit" ? /* @__PURE__ */ jsxs16("div", { className: "flex flex-col gap-3", children: [
        /* @__PURE__ */ jsxs16("div", { className: "mb-1 flex items-center gap-2", children: [
          /* @__PURE__ */ jsx21("span", { style: { color: "#3D6E7F", display: "flex" }, children: /* @__PURE__ */ jsx21(IconList, { size: 18 }) }),
          /* @__PURE__ */ jsx21("p", { className: "sub m-0 text-sm", children: "\u6240\u6709\u5BA1\u6838\u52A8\u4F5C\u7559\u75D5\uFF0C\u5012\u5E8F\u5C55\u793A\uFF0C\u6700\u65B0\u5728\u6700\u4E0A\u9762\u3002" })
        ] }),
        state.auditLog.map((log) => /* @__PURE__ */ jsxs16(
          "div",
          {
            className: "flex flex-wrap items-center gap-3 rounded-m16 px-4 py-3",
            style: { background: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.6)" },
            children: [
              /* @__PURE__ */ jsx21(
                Tag,
                {
                  tone: log.action === "\u901A\u8FC7" ? "success" : log.action === "\u62D2\u7EDD" || log.action === "\u4E0B\u67B6" ? "danger" : "muted",
                  size: "xs",
                  children: log.action
                }
              ),
              /* @__PURE__ */ jsx21("span", { className: "ink min-w-0 flex-1 truncate text-sm", children: log.target }),
              /* @__PURE__ */ jsx21("span", { className: "sub text-xs", children: log.actor }),
              /* @__PURE__ */ jsx21("span", { className: "sub text-xs", children: log.at }),
              /* @__PURE__ */ jsx21("p", { className: "sub m-0 w-full text-xs leading-5", children: log.note })
            ]
          },
          log.id
        ))
      ] }) : /* @__PURE__ */ jsxs16("div", { className: "flex flex-col gap-3", children: [
        /* @__PURE__ */ jsxs16("div", { className: "mb-1 flex flex-wrap items-center gap-3", children: [
          /* @__PURE__ */ jsxs16("span", { className: "sub flex items-center gap-2 text-sm", children: [
            /* @__PURE__ */ jsx21(IconBell, { size: 18 }),
            " \u672A\u8BFB ",
            unread,
            " \u6761"
          ] }),
          /* @__PURE__ */ jsx21(Button7, { size: "small", sx: { color: "#3D6E7F" }, onClick: () => dispatch({ type: "READ_ALL_NOTIFICATIONS" }), children: "\u5168\u90E8\u6807\u8BB0\u5DF2\u8BFB" })
        ] }),
        state.notifications.length === 0 ? /* @__PURE__ */ jsx21(EmptyState, { compact: true, icon: "\u{1F514}", title: "\u6682\u65E0\u901A\u77E5", desc: "\u6709\u65B0\u7684\u5F85\u5BA1\u5185\u5BB9\u6216\u4E3E\u62A5\u65F6\u4F1A\u51FA\u73B0\u5728\u8FD9\u91CC\u3002" }) : state.notifications.map((n) => /* @__PURE__ */ jsxs16(
          "button",
          {
            type: "button",
            onClick: () => dispatch({ type: "READ_NOTIFICATION", id: n.id }),
            className: "cursor-pointer rounded-m16 border-0 px-4 py-3 text-left",
            style: {
              background: n.unread ? "rgba(240,194,138,0.18)" : "rgba(255,255,255,0.55)",
              boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.6)"
            },
            children: [
              /* @__PURE__ */ jsxs16("div", { className: "flex flex-wrap items-center gap-2", children: [
                /* @__PURE__ */ jsx21("span", { style: { color: "#3D6E7F", display: "flex" }, children: /* @__PURE__ */ jsx21(IconInbox, { size: 16 }) }),
                /* @__PURE__ */ jsx21("span", { className: "ink text-sm font-semibold", children: n.title }),
                n.unread ? /* @__PURE__ */ jsx21(Tag, { tone: "gold", size: "xs", children: "\u672A\u8BFB" }) : null,
                /* @__PURE__ */ jsx21("span", { className: "sub ml-auto text-[11px]", children: n.at })
              ] }),
              /* @__PURE__ */ jsx21("p", { className: "sub m-0 mt-1.5 text-[13px] leading-6", children: n.desc })
            ]
          },
          n.id
        ))
      ] })
    ] }),
    /* @__PURE__ */ jsxs16(Dialog3, { open: Boolean(rejectTarget), onClose: () => setRejectTarget(null), fullWidth: true, maxWidth: "sm", children: [
      /* @__PURE__ */ jsx21(DialogTitle3, { sx: { fontWeight: 700 }, children: "\u586B\u5199\u62D2\u7EDD\u7406\u7531" }),
      /* @__PURE__ */ jsxs16(DialogContent3, { children: [
        /* @__PURE__ */ jsxs16("p", { className: "sub m-0 mb-4 text-sm leading-6", children: [
          "\u5185\u5BB9\uFF1A",
          rejectTarget ? rejectTarget.title : ""
        ] }),
        /* @__PURE__ */ jsx21(
          TextField4,
          {
            fullWidth: true,
            multiline: true,
            minRows: 3,
            placeholder: "\u8BF4\u660E\u62D2\u7EDD\u539F\u56E0\uFF0C\u4F5C\u8005\u53EF\u636E\u6B64\u6574\u6539\u540E\u91CD\u65B0\u63D0\u4EA4",
            value: rejectReason,
            onChange: (e) => setRejectReason(e.target.value)
          }
        )
      ] }),
      /* @__PURE__ */ jsxs16(DialogActions2, { sx: { px: 3, pb: 2.5 }, children: [
        /* @__PURE__ */ jsx21(Button7, { onClick: () => setRejectTarget(null), sx: { color: "#3D6E7F" }, children: "\u53D6\u6D88" }),
        /* @__PURE__ */ jsx21(Button7, { variant: "contained", color: "error", onClick: confirmReject, children: "\u786E\u8BA4\u62D2\u7EDD" })
      ] })
    ] })
  ] });
}

// src/pages/LoginPage.jsx
import React22 from "react";
import Button8 from "@mui/material/Button";
import Alert5 from "@mui/material/Alert";
import { jsx as jsx22, jsxs as jsxs17 } from "react/jsx-runtime";
var LIMITED_ACTIONS = [
  { label: "\u6D4F\u89C8\u9996\u9875\u4E0E\u53D1\u73B0\u9875", allowed: true },
  { label: "\u67E5\u770B\u5185\u5BB9\u8BE6\u60C5\u4E0E\u83B7\u53D6\u65B9\u5F0F", allowed: true },
  { label: "\u6536\u85CF\u5185\u5BB9", allowed: false },
  { label: "\u6253\u5206\u4E0E\u5199\u8BC4\u4EF7", allowed: false },
  { label: "\u53D1\u5E03\u6280\u80FD / \u7ECF\u9A8C", allowed: false },
  { label: "\u8FDB\u5165\u7BA1\u7406\u540E\u53F0", allowed: false }
];
function LoginPage() {
  const { state, login, navigate } = useApp();
  const loggedIn = state.auth.isLoggedIn;
  return /* @__PURE__ */ jsxs17("div", { className: "fade-up flex flex-col gap-5", children: [
    /* @__PURE__ */ jsxs17(GlassPanel, { radius: 32, className: "relative overflow-hidden p-6 sm:p-10", children: [
      /* @__PURE__ */ jsx22(
        "div",
        {
          className: "pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full",
          style: {
            backgroundImage: "radial-gradient(circle, rgba(94,199,217,0.32) 0%, rgba(94,199,217,0) 70%)"
          }
        }
      ),
      /* @__PURE__ */ jsxs17("div", { className: "relative mx-auto max-w-xl text-center", children: [
        /* @__PURE__ */ jsx22(
          "span",
          {
            className: "mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-m24 text-2xl font-bold text-white",
            style: {
              background: "linear-gradient(135deg,#7AAEC0 0%,#5EC7D9 100%)",
              boxShadow: "0 10px 28px rgba(94,199,217,0.36)"
            },
            children: "\u4EAB"
          }
        ),
        /* @__PURE__ */ jsx22(Tag, { tone: loggedIn ? "success" : "muted", children: loggedIn ? "\u5F53\u524D\u72B6\u6001\uFF1A\u5DF2\u767B\u5F55" : "\u5F53\u524D\u72B6\u6001\uFF1A\u672A\u767B\u5F55" }),
        /* @__PURE__ */ jsx22("h1", { className: "ink mb-0 mt-4 text-2xl font-bold sm:text-3xl", children: "\u6B22\u8FCE\u6765\u5230 Skill \u5185\u4EAB" }),
        /* @__PURE__ */ jsxs17("p", { className: "sub mb-0 mt-3 text-sm leading-7 sm:text-base", children: [
          "\u793E\u533A\u4F7F\u7528\u516C\u53F8\u7EDF\u4E00\u8EAB\u4EFD\u767B\u5F55\uFF0C\u65E0\u9700\u5355\u72EC\u6CE8\u518C\u8D26\u53F7\u3002",
          /* @__PURE__ */ jsx22("br", {}),
          "\u672C\u539F\u578B\u4E3A\u7EAF\u524D\u7AEF\u6F14\u793A\uFF0C\u70B9\u51FB\u6309\u94AE\u5373\u5207\u6362\u4E3A\u5DF2\u767B\u5F55\u6001\uFF0C\u4E0D\u4F1A\u53D1\u8D77\u4EFB\u4F55\u771F\u5B9E\u8BF7\u6C42\u3002"
        ] }),
        loggedIn ? /* @__PURE__ */ jsxs17("div", { className: "mt-7 flex flex-col items-center gap-3", children: [
          /* @__PURE__ */ jsxs17(Alert5, { severity: "success", sx: { borderRadius: "16px", textAlign: "left" }, children: [
            "\u4F60\u5DF2\u767B\u5F55\u4E3A ",
            /* @__PURE__ */ jsxs17("strong", { children: [
              state.user.dept,
              "-",
              state.user.name
            ] }),
            "\uFF0C\u5F53\u524D\u8EAB\u4EFD\u4E3A",
            state.auth.role === "admin" ? "\u7BA1\u7406\u5458" : "\u666E\u901A\u7528\u6237",
            "\u3002"
          ] }),
          /* @__PURE__ */ jsxs17("div", { className: "flex flex-wrap justify-center gap-3", children: [
            /* @__PURE__ */ jsx22(Button8, { variant: "contained", color: "primary", onClick: () => navigate("home"), children: "\u56DE\u5230\u9996\u9875" }),
            /* @__PURE__ */ jsx22(Button8, { variant: "outlined", color: "primary", onClick: () => navigate("profile"), children: "\u67E5\u770B\u4E2A\u4EBA\u4E2D\u5FC3" })
          ] })
        ] }) : /* @__PURE__ */ jsxs17("div", { className: "mt-7 flex flex-col items-center gap-3", children: [
          /* @__PURE__ */ jsx22(
            Button8,
            {
              size: "large",
              variant: "contained",
              color: "primary",
              startIcon: /* @__PURE__ */ jsx22(IconLogin, { size: 20 }),
              onClick: () => login("user", "home"),
              sx: { minWidth: 240 },
              children: "\u4F7F\u7528\u516C\u53F8\u8D26\u53F7\u767B\u5F55"
            }
          ),
          /* @__PURE__ */ jsx22(
            Button8,
            {
              size: "large",
              variant: "outlined",
              color: "primary",
              startIcon: /* @__PURE__ */ jsx22(IconShield, { size: 20 }),
              onClick: () => login("admin", "admin"),
              sx: { minWidth: 240 },
              children: "\u4EE5\u7BA1\u7406\u5458\u8EAB\u4EFD\u767B\u5F55\uFF08\u6F14\u793A\uFF09"
            }
          ),
          /* @__PURE__ */ jsx22(Button8, { sx: { color: "#3D6E7F" }, onClick: () => navigate("home"), children: "\u5148\u968F\u4FBF\u901B\u901B" })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxs17(GlassPanel, { radius: 24, className: "p-6 sm:p-7", children: [
      /* @__PURE__ */ jsx22("h2", { className: "ink m-0 text-base font-bold", children: "\u672A\u767B\u5F55\u65F6\u80FD\u505A\u4EC0\u4E48" }),
      /* @__PURE__ */ jsx22("p", { className: "sub m-0 mb-4 mt-2 text-sm leading-6", children: "\u793E\u533A\u5185\u5BB9\u9ED8\u8BA4\u5BF9\u5168\u5458\u5F00\u653E\u6D4F\u89C8\uFF0C\u6D89\u53CA\u4E2A\u4EBA\u6570\u636E\u4E0E\u5185\u5BB9\u751F\u4EA7\u7684\u64CD\u4F5C\u624D\u9700\u8981\u767B\u5F55\u3002" }),
      /* @__PURE__ */ jsx22("div", { className: "grid grid-cols-1 gap-2.5 sm:grid-cols-2", children: LIMITED_ACTIONS.map((a) => /* @__PURE__ */ jsxs17(
        "div",
        {
          className: "flex items-center gap-3 rounded-m16 px-4 py-3",
          style: {
            background: a.allowed ? "rgba(122,174,192,0.14)" : "rgba(61,110,127,0.08)",
            border: "1px solid rgba(255,255,255,0.6)"
          },
          children: [
            /* @__PURE__ */ jsx22(
              "span",
              {
                className: "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm",
                style: {
                  background: a.allowed ? "rgba(95,169,140,0.22)" : "rgba(210,112,95,0.16)",
                  color: a.allowed ? "#2E6B54" : "#96382A"
                },
                children: a.allowed ? "\u2713" : "\xD7"
              }
            ),
            /* @__PURE__ */ jsx22("span", { className: "ink text-sm", children: a.label }),
            !a.allowed ? /* @__PURE__ */ jsx22("span", { className: "sub ml-auto text-[11px]", children: "\u9700\u767B\u5F55" }) : null
          ]
        },
        a.label
      )) })
    ] }),
    /* @__PURE__ */ jsx22(GlassPanel, { radius: 24, className: "p-6 sm:p-7", children: /* @__PURE__ */ jsxs17("div", { className: "flex items-start gap-3", children: [
      /* @__PURE__ */ jsx22(
        "span",
        {
          className: "flex h-10 w-10 shrink-0 items-center justify-center rounded-m12",
          style: { background: "rgba(240,194,138,0.22)", color: "#8A5F22" },
          children: /* @__PURE__ */ jsx22(IconUser, { size: 20 })
        }
      ),
      /* @__PURE__ */ jsxs17("div", { children: [
        /* @__PURE__ */ jsx22("p", { className: "ink m-0 text-sm font-semibold", children: "\u5173\u4E8E\u8D26\u53F7\u4F53\u7CFB\u7684\u8BF4\u660E" }),
        /* @__PURE__ */ jsx22("p", { className: "sub m-0 mt-2 text-[13px] leading-6", children: "\u672C\u539F\u578B\u4E0D\u5305\u542B\u4EFB\u4F55\u771F\u5B9E\u8D26\u53F7\u4F53\u7CFB\u3001\u6570\u636E\u5E93\u4E0E\u9274\u6743\u903B\u8F91\u3002\u6B63\u5F0F\u843D\u5730\u65F6\u7684\u7EDF\u4E00\u767B\u5F55\u5BF9\u63A5\u3001\u6743\u9650\u6A21\u578B\u3001 \u6570\u636E\u5B58\u50A8\u4E0E\u5B89\u5168\u5408\u89C4\uFF0C\u7531\u540E\u7EED\u6280\u672F\u56E2\u961F\u6309\u516C\u53F8\u89C4\u8303\u5B9E\u65BD\u3002\u8FD9\u91CC\u53EA\u5448\u73B0\u4EA7\u54C1\u5F62\u6001\u4E0E\u72B6\u6001\u6D41\u8F6C\u3002" })
      ] })
    ] }) })
  ] });
}

// src/App.jsx
import { jsx as jsx23, jsxs as jsxs18 } from "react/jsx-runtime";
function renderView(view) {
  switch (view) {
    case "home":
      return /* @__PURE__ */ jsx23(HomePage, {});
    case "discover":
      return /* @__PURE__ */ jsx23(DiscoverPage, {});
    case "detail":
      return /* @__PURE__ */ jsx23(DetailPage, {});
    case "publish":
      return /* @__PURE__ */ jsx23(PublishPage, {});
    case "profile":
      return /* @__PURE__ */ jsx23(ProfilePage, {});
    case "admin":
      return /* @__PURE__ */ jsx23(AdminPage, {});
    case "login":
      return /* @__PURE__ */ jsx23(LoginPage, {});
    default:
      return /* @__PURE__ */ jsx23(HomePage, {});
  }
}
function App() {
  const { state } = useApp();
  const { view } = state;
  const isAuthGate = view === "login";
  return /* @__PURE__ */ jsxs18("div", { className: "relative min-h-screen", children: [
    /* @__PURE__ */ jsx23(AmbientBackground, { variant: isAuthGate ? "login" : view }),
    /* @__PURE__ */ jsxs18("div", { className: "relative z-10 mx-auto w-full max-w-shell px-3 pt-3 sm:px-5 lg:pb-10 lg:pt-4", children: [
      !isAuthGate && /* @__PURE__ */ jsx23(TopNav, {}),
      /* @__PURE__ */ jsx23("main", { className: isAuthGate ? "flex min-h-[82vh] items-center" : "mt-4", children: renderView(view) })
    ] }),
    !isAuthGate && /* @__PURE__ */ jsx23(BottomNav, {}),
    /* @__PURE__ */ jsx23(MoreSheet, {}),
    /* @__PURE__ */ jsx23(ToastHost, {})
  ] });
}

// src/theme/moodTheme.js
import { createTheme } from "@mui/material/styles";
var MOOD = {
  bg: "#E3F4F8",
  ink: "#1F1F1F",
  sub: "#3D6E7F",
  cyan: "#7AAEC0",
  cyanDeep: "#5EC7D9",
  gold: "#F0C28A",
  danger: "#D2705F",
  success: "#5FA98C",
  warning: "#D6A24A",
  glass: "rgba(255,255,255,0.72)",
  stroke: "rgba(255,255,255,0.60)",
  shadow: "0 10px 28px rgba(0,0,0,0.12)"
};
var FONT_STACK = [
  "Sarasa Gothic SC",
  "Sarasa Gothic",
  "PingFang SC",
  "Microsoft YaHei",
  "Hiragino Sans GB",
  "system-ui",
  "-apple-system",
  "Segoe UI",
  "sans-serif"
].join(",");
var moodTheme = createTheme({
  palette: {
    mode: "light",
    primary: { main: MOOD.cyan, dark: "#5F94A8", light: "#A6CDDA", contrastText: "#FFFFFF" },
    secondary: { main: MOOD.gold, dark: "#D9A868", light: "#F7DDBC", contrastText: "#1F1F1F" },
    success: { main: MOOD.success },
    warning: { main: MOOD.warning },
    error: { main: MOOD.danger },
    text: { primary: MOOD.ink, secondary: MOOD.sub },
    background: { default: MOOD.bg, paper: "rgba(255,255,255,0.84)" },
    divider: "rgba(122,174,192,0.28)"
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: FONT_STACK,
    h1: { fontSize: "2rem", fontWeight: 700, letterSpacing: "0.01em" },
    h2: { fontSize: "1.5rem", fontWeight: 700 },
    h3: { fontSize: "1.25rem", fontWeight: 600 },
    button: { textTransform: "none", fontWeight: 600 },
    body2: { color: MOOD.sub }
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 999, paddingLeft: 18, paddingRight: 18 },
        containedPrimary: {
          background: "linear-gradient(135deg, #7AAEC0 0%, #5EC7D9 100%)",
          color: "#FFFFFF",
          boxShadow: "0 8px 20px rgba(94,199,217,0.30)",
          "&:hover": { background: "linear-gradient(135deg, #6BA1B4 0%, #4FB9CC 100%)" }
        },
        containedSecondary: {
          background: "linear-gradient(135deg, #F0C28A 0%, #F5D6AC 100%)",
          color: "#1F1F1F",
          boxShadow: "0 8px 20px rgba(240,194,138,0.34)"
        },
        outlinedPrimary: {
          borderColor: "rgba(122,174,192,0.6)",
          background: "rgba(255,255,255,0.5)",
          "&:hover": { background: "rgba(255,255,255,0.78)", borderColor: MOOD.cyan }
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 999, fontWeight: 500 }
      }
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          background: "rgba(255,255,255,0.66)",
          backdropFilter: "blur(10px)",
          "& fieldset": { borderColor: "rgba(122,174,192,0.34)" },
          "&:hover fieldset": { borderColor: "rgba(122,174,192,0.62)" }
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: "none" },
        rounded: { borderRadius: 20 }
      }
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 24,
          background: "rgba(255,255,255,0.9)",
          backdropFilter: "blur(24px)",
          border: "1px solid rgba(255,255,255,0.7)"
        }
      }
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 600, minHeight: 44 }
      }
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: { background: "rgba(31,31,31,0.86)", borderRadius: 10, fontSize: 12 }
      }
    }
  }
});

// qa-ssr-entry.jsx
function renderHome() {
  return renderToString(
    React24.createElement(
      StyledEngineProvider,
      { injectFirst: true },
      React24.createElement(
        ThemeProvider,
        { theme: moodTheme },
        React24.createElement(AppProvider, { initialOverrides: { view: "home" } }, React24.createElement(App))
      )
    )
  );
}
export {
  renderHome
};
