"use client";

// The author's note on what this model is and is not: a standing disclaimer that
// the eight layers are one practitioner's framing, not a canonical taxonomy.
export default function ModelNotePanel({
  heading,
  closeLabel,
  title,
  paragraphs,
  onClose,
}: {
  heading: string;
  closeLabel: string;
  title: string;
  paragraphs: string[];
  onClose: () => void;
}) {
  return (
    <aside className="model-note-panel">
      <div className="model-note-head">
        <span>{heading}</span>
        <button onClick={onClose} aria-label={closeLabel}>×</button>
      </div>
      <h2>{title}</h2>
      {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
    </aside>
  );
}
