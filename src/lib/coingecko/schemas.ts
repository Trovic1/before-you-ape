import { z } from "zod";

/** Numbers CoinGecko sends as strings ("1.23") or numbers; null when absent. */
const numeric = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  });

export const TokenSchema = z.object({
  id: z.string(),
  attributes: z.object({
    address: z.string(),
    name: z.string().nullish(),
    symbol: z.string().nullish(),
    decimals: z.number().nullish(),
    image_url: z.string().nullish(),
    coingecko_coin_id: z.string().nullish(),
    price_usd: numeric,
    total_reserve_in_usd: numeric,
  }),
});

export const TokensMultiSchema = z.object({ data: z.array(TokenSchema) });

export const PoolSchema = z.object({
  id: z.string(),
  attributes: z.object({
    address: z.string(),
    name: z.string().nullish(),
    reserve_in_usd: numeric,
    pool_created_at: z.string().nullish(),
  }),
});

export const PoolsSchema = z.object({ data: z.array(PoolSchema) });

/** [timestamp (s), open, high, low, close, volume] */
export const OhlcvSchema = z.object({
  data: z.object({
    attributes: z.object({
      ohlcv_list: z.array(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()])),
    }),
  }),
});

/** prices: [timestamp (ms), price] */
export const MarketChartSchema = z.object({
  prices: z.array(z.tuple([z.number(), z.number()])),
});

export type TokenInfo = {
  address: string;
  name: string | null;
  symbol: string | null;
  decimals: number | null;
  imageUrl: string | null;
  coinId: string | null;
  priceUsd: number | null;
  liquidityUsd: number | null;
};

export type Pool = {
  address: string;
  name: string | null;
  liquidityUsd: number | null;
  createdAt: number | null; // unix seconds
};

export type Candle = { t: number; close: number };
