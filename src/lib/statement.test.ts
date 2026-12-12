import { describe, expect, it } from "vitest";
import { buildStatement, lineKey, monthlySummary, toCsv, withinPeriod } from "./statement";
import type { ValuedPayment } from "./valuation";

const DAY = 86_400;
const NOW = Date.UTC(2026, 11, 12, 12) / 1000; // 12 Dec 2026 12:00 UTC

function line(over: Partial<ValuedPayment>): ValuedPayment {
  const signature = over.signature ?? `sig${Math.random().toString(36).slice(2)}aaaaaaaa`;
  return {
    id: `${signature}:mint`,
    signature,
    blockTime: NOW - DAY,
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    amountRaw: "1",
    decimals: 6,
    amount: 100,
    from: "Sender1111",
    kind: "transfer",
    symbol: "USDC",
    name: "USD Coin",
    imageUrl: null,
    priceUsd: 1,
    priceAt: NOW - DAY,
    usd: 100,
    fxRate: 1500,
    local: 150_000,
    usdNow: 100,
    includedByDefault: true,
    note: null,
    ...over,
  };
}

describe("withinPeriod", () => {
  it("keeps lines inside the last N days", () => {
    const a = line({ blockTime: NOW - 10 * DAY });
    const b = line({ blockTime: NOW - 100 * DAY });
    expect(withinPeriod([a, b], 90, NOW)).toEqual([a]);
    expect(withinPeriod([a, b], 180, NOW)).toEqual([a, b]);
  });
});

describe("monthlySummary", () => {
  it("lists every month in the period, including empty ones, and averages over the period", () => {
    const s = buildStatement([
      line({ blockTime: Date.UTC(2026, 9, 5) / 1000 }),
      line({ blockTime: Date.UTC(2026, 11, 1) / 1000, usd: 200, local: 300_000 }),
    ]);
    const m = monthlySummary(s, 90, NOW);
    expect(m.months.map((x) => x.key)).toEqual(["2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(m.months.map((x) => x.count)).toEqual([0, 1, 0, 1]);
    expect(m.months[2]).toMatchObject({ usd: 0, local: 0 });
    expect(m.monthsWithIncome).toBe(2);
    expect(m.averageUsd).toBe(100); // 300 over 3 months
    expect(m.averageLocal).toBe(150_000);
  });

  it("crosses a year boundary", () => {
    const now = Date.UTC(2027, 0, 20) / 1000;
    const m = monthlySummary(buildStatement([]), 90, now);
    expect(m.months.map((x) => x.key)).toEqual(["2026-10", "2026-11", "2026-12", "2027-01"]);
    expect(m.averageUsd).toBe(0);
  });
});

describe("toCsv", () => {
  it("writes every line oldest first, with names and whether it counted", () => {
    const a = line({ signature: "AAAA".padEnd(64, "1"), blockTime: Date.UTC(2026, 10, 1, 12, 30) / 1000 });
    const b = line({ signature: "BBBB".padEnd(64, "1"), blockTime: Date.UTC(2026, 10, 2) / 1000, usd: null, local: null, from: null });
    const csv = toCsv([b, a], new Set([lineKey(a)]), "eur", { Sender1111: "Acme, Inc" });
    const rows = csv.trim().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain('2026-11-01 12:30,USDC,100,1,100,1500,150000,EUR,100,"Acme, Inc",Sender1111,yes,');
    expect(rows[2]).toContain("2026-11-02 00:00,USDC,100,1,,1500,,EUR,100,,,no,");
  });

  it("defuses spreadsheet formulas in names", () => {
    const csv = toCsv([line({})], new Set(), "usd", { Sender1111: "=HYPERLINK(1)" });
    expect(csv).toContain("'=HYPERLINK(1)");
  });
});
