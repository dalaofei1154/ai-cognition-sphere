"use client";

import type { Lang } from "./cognition-model";

type LanguageSwitchProps = {
  language: Lang;
  onChange: (language: Lang) => void;
};

export default function LanguageSwitch({ language, onChange }: LanguageSwitchProps) {
  return (
    <div className="language-switch" aria-label="Language">
      {([["zh", "中文"], ["en", "EN"]] as const).map(([value, label]) => (
        <button
          key={value}
          className={language === value ? "active" : ""}
          onClick={() => onChange(value)}
          aria-pressed={language === value}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
