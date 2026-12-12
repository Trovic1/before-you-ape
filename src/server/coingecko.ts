import "server-only";
import { cacheLife } from "next/cache";
import { createCoinGecko, CoinGeckoError, parsePlan, type CoinGecko } from "@/lib/coingecko/client";
import type { Candle, Pool, TokenInfo } from "@/lib/coingecko/schemas";

let client: CoinGecko | null = null;

/** The server's CoinGecko client. The key never leaves the server. */
export function coingecko(): CoinGecko {
  if (client) return client;
  const apiKey = process.env.COINGECKO_API_KEY;
  if (!apiKey) throw new Error("COINGECKO_API_KEY is not set");
  client = createCoinGecko({ apiKey, plan: parsePlan(process.env.COINGECKO_PLAN) });
  return client;
}

function notFoundAs<T>(e: unknown, fallback: T): T {
  if (e instanceof CoinGeckoError && (e.status === 404 || e.status === 400)) return fallback;
  throw e;
}

export async function getTokenPools(address: string): Promise<Pool[]> {
  "use cache";
  cacheLife("hours");
  return coingecko()
    .getTokenPools(address)
    .catch((e) => notFoundAs(e, []));
}

/** Candles before a time in the past never change, so they are cached for good. */
export async function getHourlyCandles(pool: string, token: string, before: number, limit = 1000): Promise<Candle[]> {
  "use cache";
  if (before < Date.now() / 1000 - 2 * 3600) cacheLife("max");
  else cacheLife("minutes");
  return coingecko()
    .getHourlyCandles(pool, token, before, limit)
    .catch((e) => notFoundAs(e, []));
}

export async function getTokens(addresses: string[]): Promise<TokenInfo[]> {
  "use cache";
  cacheLife("minutes");
  return coingecko()
    .getTokens(addresses)
    .catch((e) => notFoundAs(e, []));
}

/** A coin's USD prices over one fixed block (hourly for blocks under 90 days). */
export async function getCoinRange(coinId: string, from: number, to: number): Promise<Candle[]> {
  "use cache";
  if (to < Date.now() / 1000 - 2 * 3600) cacheLife("max");
  else cacheLife("minutes");
  return coingecko()
    .getCoinPriceRange(coinId, "usd", from, to)
    .catch((e) => notFoundAs(e, []));
}

/** Daily USDC prices in a currency between two day-aligned times. */
export async function getUsdcRange(vsCurrency: string, from: number, to: number): Promise<Candle[]> {
  "use cache";
  if (to < Date.now() / 1000 - 86400) cacheLife("days");
  else cacheLife("hours");
  return coingecko().getCoinPriceRange("usd-coin", vsCurrency, from, to);
}
