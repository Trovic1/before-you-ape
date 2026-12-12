"use client";

import { useCallback, useSyncExternalStore } from "react";

const EVENT = "earned:local";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** A string kept in this browser's localStorage under `key` ("" when unset). */
export function useLocalString(key: string): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(key) ?? "",
    () => "",
  );
  const set = useCallback(
    (v: string) => {
      if (v) localStorage.setItem(key, v);
      else localStorage.removeItem(key);
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}

/** A JSON record of strings in localStorage. Parsed once per change of the raw string. */
const cache = new Map<string, Record<string, string>>();
export function parseRecord(raw: string): Record<string, string> {
  const hit = cache.get(raw);
  if (hit) return hit;
  let out: Record<string, string> = {};
  try {
    const v = JSON.parse(raw || "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) {
      out = Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "string")) as Record<string, string>;
    }
  } catch {}
  cache.set(raw, out);
  return out;
}
