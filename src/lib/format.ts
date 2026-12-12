import type { Currency } from "./valuation";

export function formatMoney(n: number | null, currency: Currency | "usd"): string {
  if (n === null) return "No price";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    currencyDisplay: "narrowSymbol",
    // Whole units from 1,000 up; below that, the currency's own minor units (none for yen or won).
    ...(Math.abs(n) >= 1000 ? { maximumFractionDigits: 0 } : {}),
  }).format(n);
}

/** Token amounts: no more than 6 significant decimals, grouped thousands. */
export function formatAmount(n: number): string {
  if (n === 0) return "0";
  if (Math.abs(n) >= 1) return new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(n);
  return new Intl.NumberFormat("en-US", { maximumSignificantDigits: 4 }).format(n);
}

/** "1 Nov 2026, 12:30 UTC" */
export function formatTime(unix: number): string {
  const d = new Date(unix * 1000);
  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
  return `${date}, ${time} UTC`;
}

export function formatDate(unix: number): string {
  return new Date(unix * 1000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** "2026-11" -> "November 2026" */
export function formatMonth(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function shortAddress(a: string | null): string {
  if (!a) return "Unknown";
  return a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
}

export function solscanTx(sig: string) {
  return `https://solscan.io/tx/${sig}`;
}

export function solscanAccount(a: string) {
  return `https://solscan.io/account/${a}`;
}
