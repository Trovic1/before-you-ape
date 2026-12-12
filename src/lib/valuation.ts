import type { Payment } from "./payments";

/** Local currencies CoinGecko can price USDC in, shown in the currency picker. */
export const CURRENCIES = {
  usd: "US dollar",
  ngn: "Nigerian naira",
  inr: "Indian rupee",
  php: "Philippine peso",
  idr: "Indonesian rupiah",
  vnd: "Vietnamese dong",
  pkr: "Pakistani rupee",
  bdt: "Bangladeshi taka",
  zar: "South African rand",
  brl: "Brazilian real",
  mxn: "Mexican peso",
  ars: "Argentine peso",
  try: "Turkish lira",
  uah: "Ukrainian hryvnia",
  eur: "Euro",
  gbp: "British pound",
  cad: "Canadian dollar",
  aud: "Australian dollar",
  jpy: "Japanese yen",
  krw: "South Korean won",
} as const;

export type Currency = keyof typeof CURRENCIES;

export function isCurrency(v: string): v is Currency {
  return Object.hasOwn(CURRENCIES, v);
}

/** Payments worth less than this at receipt are left out by default (dust, spam). */
export const MIN_DEFAULT_USD = 1;

export type TokenMeta = { symbol: string | null; name: string | null; imageUrl: string | null; priceUsdNow: number | null };

export type ValuedPayment = Payment & {
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  /** USD per whole token at the hour received; null = no trustworthy price. */
  priceUsd: number | null;
  /** The pool candle the price came from (unix seconds), for transparency. */
  priceAt: number | null;
  usd: number | null;
  /** Local currency per USD on the day received; null = unknown. */
  fxRate: number | null;
  local: number | null;
  usdNow: number | null;
  /** Whether the line counts toward totals before the user changes anything. */
  includedByDefault: boolean;
  /** Why a line is left out by default, in plain English. */
  note: string | null;
};

export type PriceLookup = (mint: string, blockTime: number) => { price: number; at: number } | null;
export type RateLookup = (blockTime: number) => number | null;

/** Round to cents (or the currency's smallest everyday unit). */
export function money(n: number): number {
  return Math.round(n * 100) / 100;
}

export function valuePayments(
  payments: Payment[],
  priceAt: PriceLookup,
  rateAt: RateLookup,
  tokens: Map<string, TokenMeta>,
): ValuedPayment[] {
  return payments.map((p) => {
    const meta = tokens.get(p.mint);
    const price = priceAt(p.mint, p.blockTime);
    const usd = price ? money(p.amount * price.price) : null;
    const fxRate = rateAt(p.blockTime);
    const local = usd !== null && fxRate !== null ? money(usd * fxRate) : null;
    const usdNow = meta?.priceUsdNow != null ? money(p.amount * meta.priceUsdNow) : null;

    let note: string | null = null;
    if (usd === null) note = "No reliable price for this token at the time, so it is left out of totals.";
    else if (p.kind === "claim") note = "You signed this yourself. Tick it if it was income, like a payout you claimed.";
    else if (usd < MIN_DEFAULT_USD) note = "Under $1, often spam. Tick it to include it.";

    return {
      ...p,
      symbol: meta?.symbol ?? null,
      name: meta?.name ?? null,
      imageUrl: meta?.imageUrl ?? null,
      priceUsd: price?.price ?? null,
      priceAt: price?.at ?? null,
      usd,
      fxRate,
      local,
      usdNow,
      includedByDefault: note === null,
      note,
    };
  });
}
