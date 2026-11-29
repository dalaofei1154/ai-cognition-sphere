"use client";

import { LAYERS } from "./cognition-model";

// The eight branches of inquiry, colour-keyed to the cognitive radii.
export default function BranchLegend({ branches }: { branches: readonly string[] }) {
  return (
    <nav className="branches" aria-label="Exploration branches">
      {branches.map((branch, index) => (
        <span key={branch}>
          <i style={{ background: LAYERS[index].color }} />
          {branch}
        </span>
      ))}
    </nav>
  );
}
