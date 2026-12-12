"use client";

import { useSyncExternalStore } from "react";
import { currencyForLocales, isCurrency, type Currency } from "@/lib/currencies";

const KEY = "earned:currency";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(KEY, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(KEY, cb);
  };
}

function read(): Currency {
  const stored = localStorage.getItem(KEY);
  if (stored && isCurrency(stored)) return stored;
  return currencyForLocales(navigator.languages ?? [navigator.language]);
}

/**
 * The visitor's currency: the one they picked last (kept in localStorage), else
 * the one their browser's region uses. `serverDefault` renders before hydration.
 */
export function useCurrency(serverDefault: Currency = "usd"): [Currency, (c: string) => void] {
  const currency = useSyncExternalStore(subscribe, read, () => serverDefault);
  const set = (c: string) => {
    if (!isCurrency(c)) return;
    localStorage.setItem(KEY, c);
    window.dispatchEvent(new Event(KEY));
  };
  return [currency, set];
}
