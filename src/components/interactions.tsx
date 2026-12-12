"use client";

import { useEffect } from "react";

/**
 * Pointer-driven motion for the whole page, wired by data attributes:
 * - [data-tilt]: tilts toward the cursor in 3D, with a moving glare (--gx/--gy).
 * - [data-magnetic]: drifts toward the cursor while it's near.
 * - [data-spotlight]: a light that follows the cursor (--mx/--my).
 * - a cursor ring that grows over anything clickable, and a scroll progress bar.
 * Fine pointers only for the pointer effects; nothing moves with reduced motion.
 */
export function Interactions() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(pointer: fine)").matches;
    const cleanups: (() => void)[] = [];

    // Scroll progress.
    const bar = document.querySelector<HTMLElement>("[data-progress]");
    if (bar) {
      const onScroll = () => {
        const max = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
      };
      onScroll();
      addEventListener("scroll", onScroll, { passive: true });
      cleanups.push(() => removeEventListener("scroll", onScroll));
    }

    if (reduced || !fine) return () => cleanups.forEach((f) => f());

    // Tilt.
    for (const el of document.querySelectorAll<HTMLElement>("[data-tilt]")) {
      const max = Number(el.dataset.tilt) || 10;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--ry", `${x * max}deg`);
        el.style.setProperty("--rx", `${-y * max}deg`);
        el.style.setProperty("--gx", `${(x + 0.5) * 100}%`);
        el.style.setProperty("--gy", `${(y + 0.5) * 100}%`);
        el.dataset.active = "";
      };
      const leave = () => {
        el.style.setProperty("--ry", "0deg");
        el.style.setProperty("--rx", "0deg");
        delete el.dataset.active;
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      cleanups.push(() => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      });
    }

    // Magnetic.
    for (const el of document.querySelectorAll<HTMLElement>("[data-magnetic]")) {
      const pull = Number(el.dataset.magnetic) || 0.3;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * pull}px, ${(e.clientY - r.top - r.height / 2) * pull}px)`;
      };
      const leave = () => (el.style.transform = "");
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      cleanups.push(() => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
      });
    }

    // Spotlight.
    for (const el of document.querySelectorAll<HTMLElement>("[data-spotlight]")) {
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${e.clientX - r.left}px`);
        el.style.setProperty("--my", `${e.clientY - r.top}px`);
      };
      el.addEventListener("pointermove", move);
      cleanups.push(() => el.removeEventListener("pointermove", move));
    }

    // Cursor ring, eased toward the pointer.
    const ring = document.querySelector<HTMLElement>("[data-cursor]");
    if (ring) {
      let x = innerWidth / 2,
        y = innerHeight / 2,
        tx = x,
        ty = y,
        raf = 0;
      const tick = () => {
        x += (tx - x) * 0.2;
        y += (ty - y) * 0.2;
        ring.style.transform = `translate(${x}px, ${y}px)`;
        raf = requestAnimationFrame(tick);
      };
      const move = (e: PointerEvent) => {
        tx = e.clientX;
        ty = e.clientY;
        ring.dataset.on = "";
        const hot = (e.target as Element | null)?.closest("a, button, input, select, [data-tilt], [role=tab]");
        if (hot) ring.dataset.hot = "";
        else delete ring.dataset.hot;
      };
      const out = () => delete ring.dataset.on;
      addEventListener("pointermove", move, { passive: true });
      document.addEventListener("pointerleave", out);
      raf = requestAnimationFrame(tick);
      cleanups.push(() => {
        cancelAnimationFrame(raf);
        removeEventListener("pointermove", move);
        document.removeEventListener("pointerleave", out);
      });
    }

    return () => cleanups.forEach((f) => f());
  }, []);

  return (
    <>
      <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-[3px] print:hidden">
        <div data-progress className="h-full origin-left scale-x-0 bg-red" />
      </div>
      <div aria-hidden data-cursor className="cursor-ring print:hidden" />
    </>
  );
}

/** Splits a word into letters that lift and tint as the cursor passes. */
export function Letters({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span className={className} aria-label={text} role="text">
      {[...text].map((ch, i) =>
        ch === " " ? (
          <span key={i}> </span>
        ) : (
          <span key={i} aria-hidden className="letter" style={{ ["--d" as string]: `${i * 40}ms` }}>
            {ch}
          </span>
        ),
      )}
    </span>
  );
}
