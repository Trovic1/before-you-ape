import { describe, expect, it } from "vitest";
import { valuePayments, isCurrency, money, type TokenMeta } from "./valuation";
import { buildStatement, includedLines, lineKey, monthOf } from "./statement";
import type { Payment } from "./payments";

const NOV1 = 1_793_534_400; // 2026-11-01 12:00 UTC
const DEC1 = 1_796_126_400; // 2026-12-01 12:00 UTC

function pay(over: Partial<Payment>): Payment {
  const signature = over.signature ?? `sig${Math.random().toString(36).slice(2)}aaaaaaaaaaaa`;
  const mint = over.mint ?? "USDCmint";
  return {
    id: `${signature}:${mint}`,
    signature,
    blockTime: NOV1,
    mint,
    amountRaw: "1",
    decimals: 6,
    amount: 100,
    from: "Payer",
    kind: "transfer",
    ...over,
  };
}

const tokens = new Map<string, TokenMeta>([
  ["USDCmint", { symbol: "USDC", name: "USD Coin", imageUrl: null, priceUsdNow: 1 }],
  ["BONKmint", { symbol: "Bonk", name: "Bonk", imageUrl: null, priceUsdNow: 0.000002 }],
  ["JUNKmint", { symbol: "JUNK", name: "Junk", imageUrl: null, priceUsdNow: null }],
]);
const prices: Record<string, number> = { USDCmint: 1, BONKmint: 0.000003 };
const priceAt = (mint: string, t: number) => (mint in prices ? { price: prices[mint], at: t - 60 } : null);
const rateAt = (t: number) => (t < DEC1 ? 1500 : 1600);

describe("valuePayments", () => {
  it("converts to local currency before rounding, so small amounts are not lost", () => {
    const [v] = valuePayments([pay({ amount: 0.0025 })], priceAt, rateAt, tokens);
    expect(v.usd).toBe(0);
    expect(v.local).toBe(3.75);
  });

  it("values a payment in USD and local currency at the time received", () => {
    const [v] = valuePayments([pay({ amount: 250 })], priceAt, rateAt, tokens);
    expect(v).toMatchObject({ symbol: "USDC", usd: 250, fxRate: 1500, local: 375000, usdNow: 250, includedByDefault: true, note: null });
    expect(v.priceAt).toBe(NOV1 - 60);
  });

  it("shows then vs now for a token that moved", () => {
    const [v] = valuePayments([pay({ mint: "BONKmint", amount: 10_000_000 })], priceAt, rateAt, tokens);
    expect(v.usd).toBe(30);
    expect(v.usdNow).toBe(20);
  });

  it("leaves out a token with no price instead of guessing", () => {
    const [v] = valuePayments([pay({ mint: "JUNKmint" })], priceAt, rateAt, tokens);
    expect(v.usd).toBeNull();
    expect(v.local).toBeNull();
    expect(v.includedByDefault).toBe(false);
    expect(v.note).toMatch(/No reliable price/);
  });

  it("leaves out dust and signed claims by default, with a reason", () => {
    const [dust, claim] = valuePayments(
      [pay({ amount: 0.5 }), pay({ kind: "claim" })],
      priceAt,
      rateAt,
      tokens,
    );
    expect(dust.includedByDefault).toBe(false);
    expect(dust.note).toMatch(/Under \$1/);
    expect(claim.includedByDefault).toBe(false);
    expect(claim.note).toMatch(/signed this yourself/);
  });

  it("keeps USD when the exchange rate is unknown", () => {
    const [v] = valuePayments([pay({})], priceAt, () => null, tokens);
    expect(v.usd).toBe(100);
    expect(v.local).toBeNull();
    expect(v.includedByDefault).toBe(true);
  });
});

describe("statement", () => {
  const lines = valuePayments(
    [
      pay({ signature: "AAAAAAAAAAAAAAAA", amount: 100, from: "Superteam" }),
      pay({ signature: "BBBBBBBBBBBBBBBB", amount: 50, blockTime: DEC1, from: "Client" }),
      pay({ signature: "CCCCCCCCCCCCCCCC", mint: "BONKmint", amount: 10_000_000, from: "Superteam" }),
      pay({ signature: "DDDDDDDDDDDDDDDD", amount: 0.4 }),
      pay({ signature: "EEEEEEEEEEEEEEEE", mint: "JUNKmint" }),
    ],
    priceAt,
    rateAt,
    tokens,
  );

  it("totals the default lines by month, token and sender", () => {
    const s = buildStatement(includedLines(lines, new Set()));
    expect(s.total).toEqual({ usd: 180, local: 150000 + 80000 + 45000, usdNow: 170, count: 3 });
    expect(s.byMonth.map((g) => [g.key, g.usd])).toEqual([["2026-12", 50], ["2026-11", 130]]);
    expect(s.byToken.map((g) => [g.label, g.usd])).toEqual([["USDC", 150], ["Bonk", 30]]);
    expect(s.bySender[0]).toMatchObject({ key: "Superteam", usd: 130, count: 2 });
    expect(s.lines[0].signature).toBe("BBBBBBBBBBBBBBBB");
  });

  it("applies the user's ticks, but never counts an unpriced line", () => {
    const dust = lines.find((l) => l.signature.startsWith("D"))!;
    const first = lines.find((l) => l.signature.startsWith("A"))!;
    const junk = lines.find((l) => l.signature.startsWith("E"))!;
    const toggled = new Set([lineKey(dust), lineKey(first), lineKey(junk)]);
    const s = buildStatement(includedLines(lines, toggled));
    expect(s.total.usd).toBe(80.4);
    expect(s.lines.some((l) => l.mint === "JUNKmint")).toBe(false);
  });

  it("makes stable short line keys", () => {
    expect(lineKey({ signature: "4v3ydydyphHwWNZSTh74", mint: "EPjFWdd5" })).toBe("4v3ydydyphHwEPjF");
  });

  it("uses UTC months", () => {
    expect(monthOf(Date.UTC(2026, 10, 30, 23, 59) / 1000)).toBe("2026-11");
    expect(monthOf(Date.UTC(2026, 11, 1, 0, 0) / 1000)).toBe("2026-12");
  });
});

describe("helpers", () => {
  it("rounds money to cents and checks currencies", () => {
    expect(money(10.456)).toBe(10.46);
    expect(money(0.1 + 0.2)).toBe(0.3);
    expect(isCurrency("ngn")).toBe(true);
    expect(isCurrency("constructor")).toBe(false);
  });
});
