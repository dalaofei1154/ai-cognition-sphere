"use client";

import { CONCEPT_BY_KEY, localizedName, type Lang } from "./cognition-model";
import ConceptEvidence from "./concept-evidence";
import { CONCEPT_NOTES } from "./concept-notes";

const COPY = {
  zh: {
    paused: "漫游已暂停",
    plain: "一句话",
    what: "准确定义",
    why: "为什么",
    utility: "有什么用",
    resume: "继续漫游",
    close: "关闭概念卡片",
  },
  en: {
    paused: "Tour paused",
    plain: "In short",
    what: "Precise definition",
    why: "Why it matters",
    utility: "What it enables",
    resume: "Resume tour",
    close: "Close concept card",
  },
} as const;

type TourInspectCardProps = {
  conceptKey: string;
  language: Lang;
  onClose: () => void;
};

// A reading card that holds the tour in place. It deliberately stays inside
// the tour rather than opening the relation map, which would end the tour.
export default function TourInspectCard({ conceptKey, language, onClose }: TourInspectCardProps) {
  const concept = CONCEPT_BY_KEY.get(conceptKey);
  const note = CONCEPT_NOTES[conceptKey];
  if (!concept) return null;
  const copy = COPY[language];

  return (
    <aside className="tour-inspect" aria-label={localizedName(concept.name, language, concept.key)}>
      <div className="tour-inspect-head">
        <span>{copy.paused}</span>
        <button type="button" onClick={onClose} aria-label={copy.close}>×</button>
      </div>
      <div className="concept-meta">
        <i style={{ background: concept.layer.color }} />
        LAYER 0{concept.layer.id} · {concept.layer.short[language]}
      </div>
      <h2>{localizedName(concept.name, language, concept.key)}</h2>
      {note ? (
        <div className="concept-reading">
          <section className="concept-plain">
            <small>{copy.plain}</small>
            <p>{note.plain[language]}</p>
          </section>
          <section>
            <small>{copy.what}</small>
            <p>{note.definition[language]}</p>
          </section>
          <section>
            <small>{copy.why}</small>
            <p>{note.why[language]}</p>
          </section>
          <section>
            <small>{copy.utility}</small>
            <p>{note.utility[language]}</p>
          </section>
        </div>
      ) : (
        <p>{concept.layer.question[language]}</p>
      )}
      {note && <ConceptEvidence language={language} note={note} />}
      <button type="button" className="tour-inspect-resume" onClick={onClose}>
        {copy.resume}
      </button>
    </aside>
  );
}
