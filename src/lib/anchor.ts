import { isCurrency, type Currency } from "./currencies";
import { isPeriod, type PeriodDays } from "./statement";
import type { Payment } from "./payments";

/** The SPL Memo program (v2). */
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const MEMO_PREFIX = "paystub:v1";

/** What a stamp commits to. Facts come from Solana; totals are as shown when stamped. */
export type Stamp = {
  /** SHA-256 (hex) of the counted payments, from chain facts only. */
  facts: string;
  currency: Currency;
  period: PeriodDays;
  /** End of the period (unix seconds); the period is the `period` days before it. */
  to: number;
  /** Totals as stamped, in the local currency's whole units and in US cents. */
  totalLocal: number | null;
  totalUsdCents: number;
  count: number;
};

type Fact = Pick<Payment, "signature" | "mint" | "amountRaw" | "blockTime">;

/**
 * The canonical text the fingerprint is taken of: the wallet, the period, and
 * each counted payment as signature, mint, raw amount and time, sorted. Prices
 * are left out because a price feed can be revised by a cent; the totals are
 * checked separately, with a tolerance.
 */
export function canonicalFacts(wallet: string, period: PeriodDays, to: number, lines: Fact[]): string {
  const rows = lines
    .map((l) => `${l.signature}:${l.mint}:${l.amountRaw}:${l.blockTime}`)
    .sort();
  return [MEMO_PREFIX, wallet, period, to, ...rows].join("\n");
}

export async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function factsHash(wallet: string, period: PeriodDays, to: number, lines: Fact[]): Promise<string> {
  return sha256Hex(canonicalFacts(wallet, period, to, lines));
}

/** "paystub:v1 f=<hash> c=ngn p=180 t=1797000000 l=662242 u=48863 n=4" */
export function buildMemo(s: Stamp): string {
  return [
    MEMO_PREFIX,
    `f=${s.facts}`,
    `c=${s.currency}`,
    `p=${s.period}`,
    `t=${s.to}`,
    `l=${s.totalLocal === null ? "-" : Math.round(s.totalLocal)}`,
    `u=${s.totalUsdCents}`,
    `n=${s.count}`,
  ].join(" ");
}

/** Parses a memo written by buildMemo; null for anything else. */
export function parseMemo(memo: string): Stamp | null {
  // The memo program logs "Memo (len N): \"...\"" in some RPC views; accept the bare text inside.
  const m = memo.match(/paystub:v1( [a-z]=[^\s"]+)+/);
  if (!m) return null;
  const kv = Object.fromEntries(
    m[0]
      .split(" ")
      .slice(1)
      .map((p) => [p[0], p.slice(2)]),
  );
  const int = (v: string | undefined) => (v !== undefined && /^\d{1,15}$/.test(v) ? Number(v) : null);
  const period = int(kv.p);
  const to = int(kv.t);
  const usd = int(kv.u);
  const count = int(kv.n);
  const local = kv.l === "-" ? null : int(kv.l);
  if (!/^[0-9a-f]{64}$/.test(kv.f ?? "")) return null;
  if (!kv.c || !isCurrency(kv.c) || period === null || !isPeriod(period)) return null;
  if (to === null || usd === null || count === null || (kv.l !== "-" && local === null)) return null;
  return { facts: kv.f, currency: kv.c, period, to, totalLocal: local, totalUsdCents: usd, count };
}

/** Totals recomputed today may differ by a little from those stamped: CoinGecko can revise a candle. */
export const TOTAL_TOLERANCE = 0.02;

export function totalsAgree(stamped: number, now: number): boolean {
  if (stamped === now) return true;
  const base = Math.max(Math.abs(stamped), Math.abs(now));
  return Math.abs(stamped - now) / base <= TOTAL_TOLERANCE;
}

/** The counted lines' keys, carried in the check link so a checker counts exactly the same payments. */
export function encodeLineKeys(keys: Iterable<string>): string {
  return [...keys].sort().join(".");
}

export function decodeLineKeys(param: string | null | undefined): Set<string> {
  if (!param) return new Set();
  return new Set(param.split(".").filter((k) => /^[1-9A-HJ-NP-Za-km-z]{16}$/.test(k)));
}
