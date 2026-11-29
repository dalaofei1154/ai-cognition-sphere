import type { Lang } from "./cognition-model";
import type { BadgeId, RankId, Rarity, StyleId } from "./route-archetype";

// Names and one-liners. Kept apart from the rules in route-archetype.ts so the
// wording can be edited without touching the classification.
export const RANK_COPY: Record<RankId, Record<Lang, string>> = {
  daybreak: { zh: "破晓", en: "Daybreak" },
  starstream: { zh: "星河", en: "Starstream" },
  deepfield: { zh: "深空", en: "Deep Field" },
  horizon: { zh: "视界", en: "Event Horizon" },
};

export const STYLE_COPY: Record<StyleId, Record<Lang, string>> = {
  seeker: { zh: "溯源者", en: "Seeker" },
  surveyor: { zh: "巡天者", en: "Surveyor" },
  weaver: { zh: "织星人", en: "Weaver" },
  watcher: { zh: "守望者", en: "Watcher" },
};

export const RARITY_COPY: Record<Rarity, Record<Lang, string>> = {
  common: { zh: "常见", en: "Common" },
  uncommon: { zh: "少见", en: "Uncommon" },
  rare: { zh: "罕见", en: "Rare" },
};

export const BADGE_COPY: Record<BadgeId, Record<Lang, string>> = {
  "all-sky": { zh: "全天域", en: "All-Sky" },
  traverser: { zh: "贯星者", en: "Traverser" },
};

export const LINE_COPY: Record<RankId, Record<StyleId, Record<Lang, string>>> = {
  daybreak: {
    seeker: {
      zh: "第一次问出「它到底是怎么知道的」，从那天起，聊天框就不够用了。",
      en: "You asked how it actually knows things. The chat box has felt small ever since.",
    },
    surveyor: {
      zh: "收藏夹里躺着 37 个 AI 工具，个个都注册过，个个都能聊两句。",
      en: "Thirty-seven AI tools bookmarked, all signed up for, all worth a word or two.",
    },
    weaver: {
      zh: "用 A 写大纲，B 润色，C 出图，你的工作流比公司审批还长。",
      en: "A drafts, B polishes, C illustrates. Your workflow is longer than the approval chain.",
    },
    watcher: {
      zh: "只用一个 AI，但它比同事更懂你的语气。",
      en: "One model only, and it reads your tone better than your colleagues do.",
    },
  },
  starstream: {
    seeker: {
      zh: "读过《Attention Is All You Need》，起码读完了标题。",
      en: "You have read Attention Is All You Need. The title, at least, all the way through.",
    },
    surveyor: {
      zh: "新模型发布的第一反应：「先跑个鹈鹕测试。」",
      en: "A new model drops and your first move is the pelican test.",
    },
    weaver: {
      zh: "RAG、Agent、MCP 全接上了，现在最大的难题是让它们别互相甩锅。",
      en: "RAG, agents and MCP all wired up. The hard part is stopping them blaming each other.",
    },
    watcher: {
      zh: "你的 prompt 有版本号，还有回归测试。",
      en: "Your prompts have version numbers. And regression tests.",
    },
  },
  deepfield: {
    seeker: {
      zh: "亲眼见过 demo 现场翻车，从此开始研究它为什么翻车。",
      en: "You watched a live demo fall apart, then went looking for why.",
    },
    surveyor: {
      zh: "能分辨每一种幻觉，像观鸟人听声辨鸟。",
      en: "You tell one hallucination from another the way birders tell calls apart.",
    },
    weaver: {
      zh: "让 AI 碰到了真实世界，也收到了真实世界的报错。",
      en: "You let AI touch the real world, and the real world sent back a stack trace.",
    },
    watcher: {
      zh: "对「这个问题已经解决了」天然过敏。",
      en: "You are constitutionally allergic to the phrase “that problem is solved.”",
    },
  },
  horizon: {
    seeker: {
      zh: "聊 scaling law 能从晚饭聊到天亮。",
      en: "You can discuss scaling laws from dinner until sunrise.",
    },
    surveyor: {
      zh: "每篇新论文都读，然后发现 2017 年那篇已经说过了。",
      en: "You read every new paper, then find the 2017 one already said it.",
    },
    weaver: {
      zh: "能从对齐聊到意识，再聊回显卡价格，而且逻辑是通的。",
      en: "You go from alignment to consciousness to GPU prices, and it all follows.",
    },
    watcher: {
      zh: "被问 AGI 什么时候来，先反问：「你先定义一下 AGI。」",
      en: "Asked when AGI arrives, you ask them to define AGI first.",
    },
  },
};

export const BADGE_LINE: Record<BadgeId, Record<Lang, string>> = {
  "all-sky": {
    zh: "这片宇宙里，没有你没去过的地方。",
    en: "There is no part of this universe you have not visited.",
  },
  traverser: {
    zh: "从「帮我写个周报」走到了「意识是什么」。",
    en: "From “write my weekly update” all the way to “what is consciousness.”",
  },
};
