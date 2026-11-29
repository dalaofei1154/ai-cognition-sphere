"use client";

import type { Lang } from "./cognition-model";

const LABELS = {
  zh: { on: "关闭声音", off: "开启声音" },
  en: { on: "Sound on", off: "Sound off" },
} as const;

export default function SoundToggle({
  language,
  on,
  onToggle,
}: {
  language: Lang;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button className="sound-toggle" onClick={onToggle} aria-pressed={on}>
      <span className="sound-bars" aria-hidden="true"><i /><i /><i /></span>
      {on ? LABELS[language].on : LABELS[language].off}
    </button>
  );
}
