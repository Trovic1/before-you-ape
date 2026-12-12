import type { Candle, Pool } from "./coingecko/schemas";

export const HOUR = 3600;
export const DAY = 24 * HOUR;

/** A token price older than this, relative to the payment, is not trusted. */
export const MAX_TOKEN_PRICE_AGE = 3 * DAY;
/** An exchange rate older than this, relative to the payment, is not trusted. */
export const MAX_FX_AGE = 3 * DAY;
/** How many of a token's most liquid pools to try. */
export const MAX_POOLS = 3;
/** Candle pages per pool, 1000 trading hours each. */
export const MAX_CANDLE_PAGES = 5;

export type PricePoint = { price: number; at: number };

/**
 * The close of the latest candle that starts at or before `ts`, if it is no
 * older than `maxAge`. Candles may come in any order.
 */
export function priceAt(candles: Candle[], ts: number, maxAge: number): PricePoint | null {
  let best: Candle | null = null;
  for (const c of candles) {
    if (c.t <= ts && (best === null || c.t > best.t)) best = c;
  }
  if (!best || ts - best.t > maxAge || !(best.close > 0)) return null;
  return { price: best.close, at: best.t };
}

/** Pools worth trying, most liquid first, skipping pools with no known liquidity. */
export function candidatePools(pools: Pool[], max = MAX_POOLS): Pool[] {
  return [...pools]
    .filter((p) => (p.liquidityUsd ?? 0) > 0)
    .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))
    .slice(0, max);
}

export type PriceSource = {
  getTokenPools(address: string): Promise<Pool[]>;
  getHourlyCandles(pool: string, token: string, beforeTimestamp: number, limit?: number): Promise<Candle[]>;
};

/** Hourly candles for `token` in `pool` covering [from, to], newest page first. */
async function candlesCovering(src: PriceSource, pool: string, token: string, from: number, to: number) {
  const all: Candle[] = [];
  // Ask for the candle that contains `to` as well.
  let before = to + HOUR;
  for (let page = 0; page < MAX_CANDLE_PAGES; page++) {
    const batch = await src.getHourlyCandles(pool, token, before, 1000);
    all.push(...batch);
    if (batch.length < 1000) break;
    const oldest = Math.min(...batch.map((c) => c.t));
    // Covered once we hold a candle at or before `from`.
    if (oldest <= from) break;
    before = oldest - 1;
  }
  return all;
}

export type TokenPriceResult = {
  /** USD price per whole token, keyed by the timestamp asked for. Missing = unknown. */
  prices: Map<number, PricePoint & { pool: string }>;
};

/**
 * USD price of `token` at each of `timestamps`, from its most liquid pools.
 * Falls back to the next pool for any time the first cannot price (pool too
 * new, or no trades within MAX_TOKEN_PRICE_AGE).
 */
export async function priceTokenAt(src: PriceSource, token: string, timestamps: number[]): Promise<TokenPriceResult> {
  const prices: TokenPriceResult["prices"] = new Map();
  let remaining = [...new Set(timestamps)];
  if (remaining.length === 0) return { prices };

  const pools = candidatePools(await src.getTokenPools(token));
  for (const pool of pools) {
    // Skip pools created after every remaining payment.
    const needed = remaining.filter((ts) => pool.createdAt === null || pool.createdAt <= ts);
    if (needed.length === 0) continue;

    const candles = await candlesCovering(src, pool.address, token, Math.min(...needed), Math.max(...needed));
    for (const ts of needed) {
      const p = priceAt(candles, ts, MAX_TOKEN_PRICE_AGE);
      if (p) prices.set(ts, { ...p, pool: pool.address });
    }
    remaining = remaining.filter((ts) => !prices.has(ts));
    if (remaining.length === 0) break;
  }
  return { prices };
}

/**
 * Daily USD -> fiat rates, derived from USDC's price in both currencies on the
 * same day. Returns candles of { t, close: fiat per 1 USD }.
 */
export function usdToFiatSeries(usdcInFiat: Candle[], usdcInUsd: Candle[]): Candle[] {
  const usdByDay = new Map(usdcInUsd.map((c) => [Math.floor(c.t / DAY), c.close]));
  const out: Candle[] = [];
  for (const c of usdcInFiat) {
    const usd = usdByDay.get(Math.floor(c.t / DAY));
    if (usd && usd > 0) out.push({ t: c.t, close: c.close / usd });
  }
  return out;
}

/** The fiat-per-USD rate at `ts`: latest at or before, else the first after within MAX_FX_AGE. */
export function rateAt(series: Candle[], ts: number): PricePoint | null {
  const before = priceAt(series, ts, MAX_FX_AGE);
  if (before) return before;
  let after: Candle | null = null;
  for (const c of series) if (c.t > ts && (after === null || c.t < after.t)) after = c;
  if (after && after.t - ts <= MAX_FX_AGE) return { price: after.close, at: after.t };
  return null;
}
