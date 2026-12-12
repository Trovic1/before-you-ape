import { describe, expect, it } from "vitest";
import {
  DAY,
  HOUR,
  MAX_TOKEN_PRICE_AGE,
  COIN_BLOCK,
  candidatePools,
  coinBlocks,
  nearestPrice,
  priceAt,
  priceCoinAt,
  priceTokenAt,
  rateAt,
  usdToFiatSeries,
  type PriceSource,
} from "./pricing";
import type { Candle, Pool } from "./coingecko/schemas";
import ngn from "./__fixtures__/usdc-ngn-range.json";
import usd from "./__fixtures__/usdc-usd-range.json";

const T0 = 1_793_534_400; // 2026-11-01 12:00 UTC

describe("priceAt", () => {
  const candles: Candle[] = [
    { t: T0 - 2 * HOUR, close: 1 },
    { t: T0, close: 2 },
    { t: T0 - HOUR, close: 1.5 },
  ];

  it("uses the candle containing the time", () => {
    expect(priceAt(candles, T0 + 30 * 60, DAY)).toEqual({ price: 2, at: T0 });
  });

  it("falls back to the latest earlier candle when the hour had no trades", () => {
    expect(priceAt(candles, T0 + 5 * HOUR, DAY)).toEqual({ price: 2, at: T0 });
  });

  it("refuses a price older than the max age", () => {
    expect(priceAt(candles, T0 + 2 * DAY, DAY)).toBeNull();
  });

  it("returns null when every candle is later than the time", () => {
    expect(priceAt(candles, T0 - 3 * HOUR, DAY)).toBeNull();
  });

  it("ignores zero prices", () => {
    expect(priceAt([{ t: T0, close: 0 }], T0, DAY)).toBeNull();
  });
});

describe("candidatePools", () => {
  it("sorts by liquidity, drops unknown liquidity and caps the count", () => {
    const pools: Pool[] = [
      { address: "a", name: null, liquidityUsd: 10, createdAt: 0 },
      { address: "b", name: null, liquidityUsd: null, createdAt: 0 },
      { address: "c", name: null, liquidityUsd: 1000, createdAt: 0 },
      { address: "d", name: null, liquidityUsd: 500, createdAt: 0 },
      { address: "e", name: null, liquidityUsd: 50, createdAt: 0 },
    ];
    expect(candidatePools(pools, 3).map((p) => p.address)).toEqual(["c", "d", "e"]);
  });
});

function fakeSource(pools: Pool[], candlesByPool: Record<string, Candle[]>) {
  const calls: string[] = [];
  const src: PriceSource = {
    getTokenPools: async () => pools,
    getHourlyCandles: async (pool, _token, before, limit = 1000) => {
      calls.push(pool);
      return (candlesByPool[pool] ?? [])
        .filter((c) => c.t < before)
        .sort((a, b) => b.t - a.t)
        .slice(0, limit);
    },
  };
  return { src, calls };
}

describe("priceTokenAt", () => {
  it("prices every time from the most liquid pool", async () => {
    const { src, calls } = fakeSource(
      [
        { address: "small", name: null, liquidityUsd: 10, createdAt: 0 },
        { address: "big", name: null, liquidityUsd: 1e6, createdAt: 0 },
      ],
      { big: [{ t: T0, close: 0.25 }, { t: T0 + DAY, close: 0.3 }] },
    );
    const { prices } = await priceTokenAt(src, "MINT", [T0 + 600, T0 + DAY + 600]);
    expect(prices.get(T0 + 600)?.price).toBe(0.25);
    expect(prices.get(T0 + DAY + 600)?.price).toBe(0.3);
    expect(calls).toEqual(["big"]);
  });

  it("falls back to an older pool for payments made before the top pool existed", async () => {
    const { src } = fakeSource(
      [
        { address: "new", name: null, liquidityUsd: 1e6, createdAt: T0 + DAY },
        { address: "old", name: null, liquidityUsd: 1e4, createdAt: T0 - 30 * DAY },
      ],
      { new: [{ t: T0 + 2 * DAY, close: 5 }], old: [{ t: T0, close: 4 }] },
    );
    const { prices } = await priceTokenAt(src, "MINT", [T0 + 60, T0 + 2 * DAY + 60]);
    expect(prices.get(T0 + 60)).toMatchObject({ price: 4, pool: "old" });
    expect(prices.get(T0 + 2 * DAY + 60)).toMatchObject({ price: 5, pool: "new" });
  });

  it("leaves a time unpriced when no pool traded recently enough", async () => {
    const { src } = fakeSource([{ address: "p", name: null, liquidityUsd: 1, createdAt: 0 }], {
      p: [{ t: T0, close: 1 }],
    });
    const { prices } = await priceTokenAt(src, "MINT", [T0 + MAX_TOKEN_PRICE_AGE + HOUR]);
    expect(prices.size).toBe(0);
  });

  it("pages back through more than 1000 candles", async () => {
    const many: Candle[] = Array.from({ length: 2500 }, (_, i) => ({ t: T0 - i * HOUR, close: i + 1 }));
    const { src, calls } = fakeSource([{ address: "p", name: null, liquidityUsd: 1, createdAt: 0 }], { p: many });
    const { prices } = await priceTokenAt(src, "MINT", [T0 - 2000 * HOUR, T0]);
    expect(prices.get(T0)?.price).toBe(1);
    expect(prices.get(T0 - 2000 * HOUR)?.price).toBe(2001);
    expect(calls).toHaveLength(3);
  });

  it("makes no calls for an empty list", async () => {
    const { src, calls } = fakeSource([], {});
    expect((await priceTokenAt(src, "MINT", [])).prices.size).toBe(0);
    expect(calls).toHaveLength(0);
  });
});

describe("usdToFiatSeries and rateAt", () => {
  const toCandles = (p: number[][]) => p.map(([ms, v]) => ({ t: Math.floor(ms / 1000), close: v }));
  const series = usdToFiatSeries(toCandles(ngn.prices), toCandles(usd.prices));

  it("derives a plausible naira rate from real USDC prices", () => {
    expect(series.length).toBeGreaterThan(0);
    const r = rateAt(series, T0)!;
    expect(r.price).toBeGreaterThan(1000);
    expect(r.price).toBeLessThan(2500);
  });

  it("uses the next rate when the payment is just before the series starts", () => {
    const first = series[0];
    expect(rateAt(series, first.t - HOUR)?.at).toBe(first.t);
  });

  it("returns null far outside the series", () => {
    expect(rateAt(series, T0 + 365 * DAY)).toBeNull();
  });
});

describe("coinBlocks", () => {
  it("groups timestamps into fixed blocks, each padded a day and capped at now", () => {
    const b = Math.floor(T0 / COIN_BLOCK);
    const blocks = coinBlocks([T0, T0 + HOUR, T0 - COIN_BLOCK], T0 + DAY);
    expect(blocks).toEqual([
      [(b - 1) * COIN_BLOCK - DAY, b * COIN_BLOCK + DAY],
      [b * COIN_BLOCK - DAY, T0 + DAY],
    ]);
    for (const [from, to] of blocks) expect(to - from).toBeLessThan(90 * DAY);
  });
});

describe("priceCoinAt", () => {
  it("prices each time from the coin's own hourly series", async () => {
    const calls: Array<[number, number]> = [];
    const series: Candle[] = [
      { t: T0 - 20 * 60, close: 1.0002 },
      { t: T0 + 40 * 60, close: 0.9999 },
    ];
    const prices = await priceCoinAt(
      async (a, b) => {
        calls.push([a, b]);
        return series;
      },
      [T0, T0, T0 + 10 * HOUR],
      T0 + DAY,
    );
    expect(calls).toHaveLength(1);
    expect(prices.get(T0)).toEqual({ price: 1.0002, at: T0 - 20 * 60 });
    // Ten hours from the nearest point: too far to trust.
    expect(prices.has(T0 + 10 * HOUR)).toBe(false);
  });

  it("uses the next point when nothing comes before", () => {
    expect(nearestPrice([{ t: T0 + 600, close: 2 }], T0, HOUR)).toEqual({ price: 2, at: T0 + 600 });
    expect(nearestPrice([{ t: T0 + 2 * HOUR, close: 2 }], T0, HOUR)).toBeNull();
  });
});
