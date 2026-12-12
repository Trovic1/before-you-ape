import type { z } from "zod";
import {
  MarketChartSchema,
  OhlcvSchema,
  PoolsSchema,
  TokensMultiSchema,
  type Candle,
  type Pool,
  type TokenInfo,
} from "./schemas";

export type CoinGeckoPlan = "demo" | "pro";

export type CoinGeckoConfig = {
  apiKey: string;
  plan: CoinGeckoPlan;
  fetch?: typeof fetch;
  /** Wait used before the single retry on a 429. Overridable for tests. */
  sleep?: (ms: number) => Promise<void>;
};

const HOSTS: Record<CoinGeckoPlan, { base: string; header: string; multiMax: number }> = {
  demo: { base: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key", multiMax: 30 },
  pro: { base: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key", multiMax: 50 },
};

export const NETWORK = "solana";

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CoinGeckoError";
  }
}

export function parsePlan(value: string | undefined): CoinGeckoPlan {
  return value === "pro" ? "pro" : "demo";
}

export function createCoinGecko(config: CoinGeckoConfig) {
  const host = HOSTS[config.plan];
  const doFetch = config.fetch ?? fetch;
  const sleep = config.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  async function get<S extends z.ZodType>(
    path: string,
    params: Record<string, string | number | undefined>,
    schema: S,
  ): Promise<z.infer<S>> {
    const url = new URL(host.base + path);
    for (const [k, v] of Object.entries(params)) if (v !== undefined) url.searchParams.set(k, String(v));

    const init = { headers: { accept: "application/json", [host.header]: config.apiKey } };
    let res = await doFetch(url, init);
    if (res.status === 429) {
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 2000);
      res = await doFetch(url, init);
    }
    if (!res.ok) {
      // Never include the request headers (they hold the key) in errors.
      throw new CoinGeckoError(`CoinGecko ${path} failed with HTTP ${res.status}`, res.status);
    }
    return schema.parse(await res.json());
  }

  return {
    plan: config.plan,

    /** Name, symbol, decimals, image and current USD price for up to any number of mints. */
    async getTokens(addresses: string[]): Promise<TokenInfo[]> {
      const unique = [...new Set(addresses)];
      const out: TokenInfo[] = [];
      for (let i = 0; i < unique.length; i += host.multiMax) {
        const chunk = unique.slice(i, i + host.multiMax);
        const res = await get(`/onchain/networks/${NETWORK}/tokens/multi/${chunk.join(",")}`, {}, TokensMultiSchema);
        for (const t of res.data) {
          const a = t.attributes;
          out.push({
            address: a.address,
            name: a.name ?? null,
            symbol: a.symbol ?? null,
            decimals: a.decimals ?? null,
            imageUrl: a.image_url && !a.image_url.includes("missing") ? a.image_url : null,
            coinId: a.coingecko_coin_id ?? null,
            priceUsd: a.price_usd,
            liquidityUsd: a.total_reserve_in_usd,
          });
        }
      }
      return out;
    },

    /** Top pools for a token, most liquid first. */
    async getTokenPools(address: string): Promise<Pool[]> {
      const res = await get(`/onchain/networks/${NETWORK}/tokens/${address}/pools`, { page: 1 }, PoolsSchema);
      return res.data.map((p) => ({
        address: p.attributes.address,
        name: p.attributes.name ?? null,
        liquidityUsd: p.attributes.reserve_in_usd,
        createdAt: p.attributes.pool_created_at ? Math.floor(Date.parse(p.attributes.pool_created_at) / 1000) : null,
      }));
    },

    /**
     * Hourly USD candles for `token` in `pool`, newest first, ending at or before
     * `beforeTimestamp`. Hours with no trades have no candle. Max 1000 per call.
     */
    async getHourlyCandles(pool: string, token: string, beforeTimestamp: number, limit = 1000): Promise<Candle[]> {
      const res = await get(
        `/onchain/networks/${NETWORK}/pools/${pool}/ohlcv/hour`,
        { aggregate: 1, before_timestamp: beforeTimestamp, limit, currency: "usd", token },
        OhlcvSchema,
      );
      return res.data.attributes.ohlcv_list.map(([t, , , , close]) => ({ t, close }));
    },

    /** Daily (or finer) prices of a CoinGecko coin in `vsCurrency` between two unix-second times. */
    async getCoinPriceRange(coinId: string, vsCurrency: string, from: number, to: number): Promise<Candle[]> {
      const res = await get(
        `/coins/${coinId}/market_chart/range`,
        { vs_currency: vsCurrency, from, to },
        MarketChartSchema,
      );
      return res.prices.map(([ms, close]) => ({ t: Math.floor(ms / 1000), close }));
    },
  };
}

export type CoinGecko = ReturnType<typeof createCoinGecko>;
