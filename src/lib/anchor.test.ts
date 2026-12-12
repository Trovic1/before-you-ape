import { describe, expect, it } from "vitest";
import {
  buildMemo,
  canonicalFacts,
  decodeLineKeys,
  encodeLineKeys,
  factsHash,
  parseMemo,
  sha256Hex,
  totalsAgree,
  type Stamp,
} from "./anchor";

const a = { signature: "5sig".padEnd(88, "A"), mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", amountRaw: "250000000", blockTime: 1796482800 };
const b = { signature: "3sig".padEnd(88, "B"), mint: "So11111111111111111111111111111111111111112", amountRaw: "1500000000", blockTime: 1796889600 };

describe("fingerprint", () => {
  it("is SHA-256", async () => {
    expect(await sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("ignores line order but not amounts, period or wallet", async () => {
    const h = await factsHash("W", 180, 1797000000, [a, b]);
    expect(await factsHash("W", 180, 1797000000, [b, a])).toBe(h);
    expect(await factsHash("W", 180, 1797000000, [a, { ...b, amountRaw: "1500000001" }])).not.toBe(h);
    expect(await factsHash("W", 90, 1797000000, [a, b])).not.toBe(h);
    expect(await factsHash("X", 180, 1797000000, [a, b])).not.toBe(h);
    expect(canonicalFacts("W", 180, 1, [])).toBe("paystub:v1\nW\n180\n1");
  });
});

describe("memo", () => {
  const stamp: Stamp = {
    facts: "ab".repeat(32),
    currency: "ngn",
    period: 180,
    to: 1797000000,
    totalLocal: 662241.72,
    totalUsdCents: 48863,
    count: 4,
  };

  it("round-trips and stays short", () => {
    const memo = buildMemo(stamp);
    expect(memo.length).toBeLessThan(200);
    expect(parseMemo(memo)).toEqual({ ...stamp, totalLocal: 662242 });
    expect(parseMemo(`Memo (len 150): "${memo}"`)?.facts).toBe(stamp.facts);
  });

  it("keeps an unknown local total as unknown", () => {
    expect(parseMemo(buildMemo({ ...stamp, totalLocal: null }))?.totalLocal).toBeNull();
  });

  it("rejects anything else", () => {
    expect(parseMemo("hello")).toBeNull();
    expect(parseMemo(buildMemo(stamp).replace("c=ngn", "c=xyz"))).toBeNull();
    expect(parseMemo(buildMemo(stamp).replace("p=180", "p=7"))).toBeNull();
    expect(parseMemo(buildMemo(stamp).replace(/f=\w+/, "f=1234"))).toBeNull();
  });
});

describe("totalsAgree", () => {
  it("allows a 2% revision, no more", () => {
    expect(totalsAgree(48863, 48870)).toBe(true);
    expect(totalsAgree(100_000, 101_900)).toBe(true);
    expect(totalsAgree(100_000, 103_000)).toBe(false);
    expect(totalsAgree(0, 0)).toBe(true);
  });
});

describe("line keys", () => {
  it("round-trips line keys and drops junk", () => {
    const keys = ["5sigAAAAAAAAEPjF", "3sigBBBBBBBBSo11"];
    expect(decodeLineKeys(encodeLineKeys(keys))).toEqual(new Set(keys));
    expect(decodeLineKeys("bad.<script>.5sigAAAAAAAAEPjF")).toEqual(new Set(["5sigAAAAAAAAEPjF"]));
    expect(decodeLineKeys(null).size).toBe(0);
  });
});
