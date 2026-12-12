import { describe, expect, it, vi } from "vitest";
import { createCoinGecko, CoinGeckoError, parsePlan } from "./client";
import multi from "../__fixtures__/tokens-multi.json";
import pools from "../__fixtures__/jup-pools.json";
import ohlcv from "../__fixtures__/jup-ohlcv-hour.json";
import ngn from "../__fixtures__/usdc-ngn-range.json";

const JUP = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";

function fakeFetch(...bodies: Array<{ status?: number; body?: unknown; headers?: Record<string, string> }>) {
  const calls: Array<{ url: URL; headers: Record<string, string> }> = [];
  let i = 0;
  const fn = vi.fn(async (url: URL | string, init?: RequestInit) => {
    calls.push({ url: new URL(url.toString()), headers: (init?.headers ?? {}) as Record<string, string> });
    const r = bodies[Math.min(i++, bodies.length - 1)];
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status ?? 200, headers: r.headers });
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

describe("createCoinGecko", () => {
  it("uses the demo host and header on the demo plan", async () => {
    const f = fakeFetch({ body: multi });
    const cg = createCoinGecko({ apiKey: "k", plan: "demo", fetch: f.fn });
    await cg.getTokens([JUP]);
    expect(f.calls[0].url.origin).toBe("https://api.coingecko.com");
    expect(f.calls[0].headers["x-cg-demo-api-key"]).toBe("k");
  });

  it("uses the pro host and header on the pro plan", async () => {
    const f = fakeFetch({ body: multi });
    const cg = createCoinGecko({ apiKey: "k", plan: "pro", fetch: f.fn });
    await cg.getTokens([JUP]);
    expect(f.calls[0].url.origin).toBe("https://pro-api.coingecko.com");
    expect(f.calls[0].headers["x-cg-pro-api-key"]).toBe("k");
  });

  it("parses token info from a real response", async () => {
    const cg = createCoinGecko({ apiKey: "k", plan: "demo", fetch: fakeFetch({ body: multi }).fn });
    const tokens = await cg.getTokens([JUP]);
    const jup = tokens.find((t) => t.address === JUP)!;
    expect(jup.symbol).toBe("JUP");
    expect(jup.decimals).toBe(6);
    expect(jup.coinId).toBe("jupiter-exchange-solana");
    expect(jup.priceUsd).toBeGreaterThan(0);
  });

  it("splits large token lists into chunks of 30 on demo", async () => {
    const f = fakeFetch({ body: { data: [] } });
    const cg = createCoinGecko({ apiKey: "k", plan: "demo", fetch: f.fn });
    await cg.getTokens(Array.from({ length: 65 }, (_, i) => `mint${i}`));
    expect(f.calls).toHaveLength(3);
  });

  it("parses pools with creation time", async () => {
    const cg = createCoinGecko({ apiKey: "k", plan: "demo", fetch: fakeFetch({ body: pools }).fn });
    const list = await cg.getTokenPools(JUP);
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].address).toBe("C8Gr6AUuq9hEdSYJzoEpNcdjpojPZwqG5MtQbeouNNwg");
    expect(list[0].createdAt).toBe(Math.floor(Date.parse("2024-03-19T03:11:43Z") / 1000));
    expect(list[0].liquidityUsd).toBeGreaterThan(0);
  });

  it("asks for hourly USD candles of the given token", async () => {
    const f = fakeFetch({ body: ohlcv });
    const cg = createCoinGecko({ apiKey: "k", plan: "demo", fetch: f.fn });
    const candles = await cg.getHourlyCandles("POOL", JUP, 1793534400, 48);
    const q = f.calls[0].url.searchParams;
    expect(f.calls[0].url.pathname).toBe("/api/v3/onchain/networks/solana/pools/POOL/ohlcv/hour");
    expect(q.get("token")).toBe(JUP);
    expect(q.get("currency")).toBe("usd");
    expect(q.get("before_timestamp")).toBe("1793534400");
    expect(candles.length).toBeGreaterThan(0);
    expect(candles[0].close).toBeGreaterThan(0.05);
    expect(candles[0].close).toBeLessThan(5);
  });

  it("converts market chart milliseconds to seconds", async () => {
    const cg = createCoinGecko({ apiKey: "k", plan: "demo", fetch: fakeFetch({ body: ngn }).fn });
    const series = await cg.getCoinPriceRange("usd-coin", "ngn", 1, 2);
    expect(series[0].t).toBe(Math.floor(ngn.prices[0][0] / 1000));
    expect(series[0].close).toBeGreaterThan(500);
  });

  it("retries once after a 429, waiting for Retry-After", async () => {
    const f = fakeFetch({ status: 429, headers: { "retry-after": "3" } }, { body: multi });
    const sleep = vi.fn(async () => {});
    const cg = createCoinGecko({ apiKey: "k", plan: "demo", fetch: f.fn, sleep });
    await cg.getTokens([JUP]);
    expect(sleep).toHaveBeenCalledWith(3000);
    expect(f.calls).toHaveLength(2);
  });

  it("throws a clear error without the key after a second failure", async () => {
    const f = fakeFetch({ status: 429 }, { status: 429 });
    const cg = createCoinGecko({ apiKey: "secret-key", plan: "demo", fetch: f.fn, sleep: async () => {} });
    const err = await cg.getTokens([JUP]).catch((e) => e);
    expect(err).toBeInstanceOf(CoinGeckoError);
    expect(err.status).toBe(429);
    expect(String(err.message)).not.toContain("secret-key");
  });

  it("defaults the plan to demo", () => {
    expect(parsePlan(undefined)).toBe("demo");
    expect(parsePlan("pro")).toBe("pro");
    expect(parsePlan("anything")).toBe("demo");
  });
});
