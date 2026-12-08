import type { Lang } from "./cognition-model";
import { ROUTE_HEADER } from "./personal-route";

// The 30-second test: tick the things you have done, get an AITI without a
// trip to your own AI. Each line lights one star, chosen so the list reaches
// from the surface (layer 1) to the boundary (layer 8); the picks are written
// in the same ACS-PATH format an AI would return, so the rest of the flow is
// unchanged. It is coarser than a written story, and the flow says so.

export type QuickItem = { key: string; zh: string; en: string };

export const QUICK_ITEMS: QuickItem[] = [
  { key: "1:CHATBOT", zh: "和聊天 AI 聊过天、问过问题", en: "Chatted with an AI or asked it questions" },
  { key: "1:IMAGE GENERATION", zh: "用 AI 生成过图片或视频", en: "Made images or video with AI" },
  { key: "1:PROMPT", zh: "反复改提示词，让回答更准", en: "Reworked a prompt until the answer got better" },
  { key: "1:AI CODING", zh: "用 AI 写过代码或小工具", en: "Wrote code or a small tool with AI" },
  { key: "2:RAG", zh: "让 AI 先读我的文档再回答", en: "Had an AI read my documents before answering" },
  { key: "2:API", zh: "通过 API 把模型接进自己的程序", en: "Called a model from my own program through an API" },
  { key: "2:AGENT", zh: "搭过会自己调用工具的智能体", en: "Built an agent that calls tools by itself" },
  { key: "3:FINE-TUNING", zh: "微调过模型，或训练过 LoRA", en: "Fine-tuned a model or trained a LoRA" },
  { key: "3:TRANSFORMER", zh: "弄懂过 Transformer 和注意力机制", en: "Worked out how transformers and attention work" },
  { key: "4:EVALUATION", zh: "给 AI 做过评测，对比过模型效果", en: "Evaluated an AI system or compared models" },
  { key: "5:CONTROL", zh: "让 AI 控制过机器人或真实设备", en: "Let an AI control a robot or a real device" },
  { key: "6:HALLUCINATION", zh: "被 AI 幻觉坑过，并想办法防住", en: "Got burned by a hallucination and guarded against it" },
  { key: "6:ALIGNMENT", zh: "研究过对齐、安全或可解释性", en: "Studied alignment, safety or interpretability" },
  { key: "7:CAUSAL INFERENCE", zh: "用概率、因果或控制论想过 AI 的极限", en: "Thought about AI's limits through probability, causality or control" },
  { key: "8:UNDERSTANDING", zh: "认真想过 AI 到底算不算“理解”", en: "Seriously asked whether AI really understands" },
];

const layerOf = (key: string) => Number(key.split(":")[0]);

/** The picks as the reply an AI would have written, surface first. */
export function quickReply(picked: string[], language: Lang) {
  const items = QUICK_ITEMS
    .filter((item) => picked.includes(item.key))
    .sort((a, b) => layerOf(a.key) - layerOf(b.key));
  return [
    ROUTE_HEADER,
    "title: " + (language === "zh" ? "我的 30 秒 AITI" : "My 30-second AITI"),
    ...items.map((item) => item.key + " | " + item[language]),
  ].join("\n");
}
