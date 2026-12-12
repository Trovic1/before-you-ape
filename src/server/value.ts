import "server-only";
import { DAY, priceCoinAt, priceTokenAt, rateAt, usdToFiatSeries, type PricePoint } from "@/lib/pricing";
import { valuePayments, type Currency, type TokenMeta, type ValuedPayment } from "@/lib/valuation";
import type { Payment } from "@/lib/payments";
import { getCoinRange, getHourlyCandles, getTokenPools, getTokens, getUsdcRange } from "./coingecko";

/** Most distinct tokens priced per request, to stay inside API limits. */
export const MAX_MINTS = 60;

/** Align candle requests to whole days so repeat scans share cache entries. */
function dayCeil(t: number) {
  return Math.ceil(t / DAY) * DAY;
}

const cachedSource = {
  getTokenPools,
  getHourlyCandles: (pool: string, token: string, before: number, limit?: number) =>
    getHourlyCandles(pool, token, Math.min(dayCeil(before), Math.floor(Date.now() / 1000 / 3600) * 3600 + 3600), limit),
};

async function pooled<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

export type ValueResult = {
  lines: ValuedPayment[];
  currency: Currency;
  /** Mints skipped because the request had too many distinct tokens. */
  skippedMints: number;
};

export async function valueWalletPayments(payments: Payment[], currency: Currency): Promise<ValueResult> {
  // Price the tokens that appear most first.
  const counts = new Map<string, number>();
  for (const p of payments) counts.set(p.mint, (counts.get(p.mint) ?? 0) + 1);
  const mints = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)!);
  const priced = mints.slice(0, MAX_MINTS);

  const tokenInfo = await getTokens(priced);
  const coinIds = new Map(tokenInfo.filter((t) => t.coinId).map((t) => [t.address, t.coinId!]));
  const now = Math.floor(Date.now() / 1000);

  // Listed coins (SOL, USDC, USDT, JUP...) are priced from CoinGecko's own price
  // history. Only unlisted long-tail tokens fall back to DEX pool candles.
  const priceMaps = await pooled(priced, 3, async (mint) => {
    const times = payments.filter((p) => p.mint === mint).map((p) => p.blockTime);
    const coinId = coinIds.get(mint);
    if (coinId) {
      const prices = await priceCoinAt((a, b) => getCoinRange(coinId, a, b), times, now);
      if (prices.size > 0) return { prices };
    }
    return priceTokenAt(cachedSource, mint, times);
  });

  const byMint = new Map<string, Map<number, PricePoint>>();
  priced.forEach((m, i) => byMint.set(m, priceMaps[i].prices));

  const tokens = new Map<string, TokenMeta>(
    tokenInfo.map((t) => [t.address, { symbol: t.symbol, name: t.name, imageUrl: t.imageUrl, priceUsdNow: t.priceUsd }]),
  );

  let rate: (t: number) => number | null = () => 1;
  if (currency !== "usd" && payments.length > 0) {
    const times = payments.map((p) => p.blockTime);
    const from = Math.floor(Math.min(...times) / DAY) * DAY - 3 * DAY;
    const to = Math.min(dayCeil(Math.max(...times)) + DAY, Math.floor(Date.now() / 1000));
    const [inFiat, inUsd] = await Promise.all([getUsdcRange(currency, from, to), getUsdcRange("usd", from, to)]);
    const series = usdToFiatSeries(inFiat, inUsd);
    rate = (t) => rateAt(series, t)?.price ?? null;
  }

  const lines = valuePayments(payments, (mint, t) => byMint.get(mint)?.get(t) ?? null, rate, tokens);
  return { lines, currency, skippedMints: mints.length - priced.length };
}
