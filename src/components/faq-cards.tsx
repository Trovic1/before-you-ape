"use client";

import { useId, useState } from "react";

export type Faq = { q: string; a: React.ReactNode };

/** Questions as a stack of index cards with tabs. Arrow keys move between tabs. */
export function FaqCards({ items }: { items: Faq[] }) {
  const [open, setOpen] = useState(0);
  const base = useId();
  return (
    <div>
      <div role="tablist" aria-label="Questions" className="flex flex-wrap gap-1">
        {items.map((f, i) => (
          <button
            key={f.q}
            role="tab"
            id={`${base}-t${i}`}
            aria-selected={open === i}
            aria-controls={`${base}-p${i}`}
            tabIndex={open === i ? 0 : -1}
            onClick={() => setOpen(i)}
            onKeyDown={(e) => {
              const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
              if (!d) return;
              e.preventDefault();
              const n = (open + d + items.length) % items.length;
              setOpen(n);
              document.getElementById(`${base}-t${n}`)?.focus();
            }}
            className={`px-4 pb-3 pt-3 text-left text-[16px] transition-[transform,background-color,color] duration-300 ${
              open === i ? "bg-blue font-semibold text-white" : "bg-surface text-ink hover:-translate-y-1 hover:bg-edge"
            }`}
          >
            {f.q}
          </button>
        ))}
      </div>
      {items.map((f, i) => (
        <div
          key={f.q}
          role="tabpanel"
          id={`${base}-p${i}`}
          aria-labelledby={`${base}-t${i}`}
          hidden={open !== i}
          className="bg-blue px-6 pb-10 pt-8 text-white sm:px-10 sm:pb-14 sm:pt-10"
        >
          <p className="display text-[40px] sm:text-[64px]">{f.q}</p>
          <div className="rise mt-5 max-w-[60ch] text-[18px] leading-relaxed">{f.a}</div>
        </div>
      ))}
    </div>
  );
}
