import { describe, expect, it, vi } from "vitest";
import { Keypair, type Connection } from "@solana/web3.js";
import { scanPayments, signaturesSince, withRetry, HISTORY_DAYS } from "./chain";
import fixtures from "./__fixtures__/txs-usdc.json";

const TRANSFER_SIG = "4v3ydydyphHwWNZSTh74UVAoGmC4JxfsM37mDg8eThYEuv83QDKNvVR3DacrXvGFQFFh3Q2MTkHMDKCvQ2RtUAxb";
const RECIPIENT = "GG1F51rf5Hw2nVcNyBiyxREGRMx59NBbxeeAYafQeJcv";
const NOW = 1797100000;

function sig(signature: string, blockTime: number) {
  return { signature, blockTime, slot: 1, err: null, memo: null, confirmationStatus: "finalized" as const };
}

describe("signaturesSince", () => {
  it("stops at the first signature older than the cutoff", async () => {
    const conn = {
      getSignaturesForAddress: vi.fn(async () => [sig("a", 300), sig("b", 200), sig("c", 100)]),
    } as unknown as Connection;
    const r = await signaturesSince(conn, Keypair.generate().publicKey, 150);
    expect(r.sigs.map((s) => s.signature)).toEqual(["a", "b"]);
    expect(r.truncated).toBe(false);
  });

  it("pages with `before` and reports truncation at the cap", async () => {
    const page = (start: number) => Array.from({ length: 1000 }, (_, i) => sig(`s${start + i}`, 1e9 - start - i));
    const get = vi.fn(async (_a: unknown, o: { before?: string }) => (o.before ? page(1000) : page(0)));
    const conn = { getSignaturesForAddress: get } as unknown as Connection;
    const r = await signaturesSince(conn, Keypair.generate().publicKey, 0, 2000);
    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls[1][1].before).toBe("s999");
    expect(r.sigs).toHaveLength(2000);
    expect(r.truncated).toBe(true);
  });
});

describe("withRetry", () => {
  it("retries rate limits and then succeeds", async () => {
    let n = 0;
    const fn = vi.fn(async () => {
      if (n++ < 2) throw new Error("429 Too Many Requests");
      return "ok";
    });
    await expect(withRetry(fn, 5, 1)).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does not retry other errors", async () => {
    const fn = vi.fn(async () => {
      throw new Error("invalid param");
    });
    await expect(withRetry(fn, 5, 1)).rejects.toThrow("invalid param");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("scanPayments", () => {
  it("reads the wallet and its token accounts, dedupes and keeps only income", async () => {
    const tokenAccount = Keypair.generate().publicKey;
    const conn = {
      getTokenAccountsByOwner: vi.fn(async (_o: unknown, f: { programId: { toBase58(): string } }) => ({
        value: f.programId.toBase58().startsWith("Tokenkeg") ? [{ pubkey: tokenAccount }] : [],
      })),
      // The same transfer shows up under both the wallet and its token account.
      getSignaturesForAddress: vi.fn(async () => [sig(TRANSFER_SIG, 1797058335)]),
      getParsedTransaction: vi.fn(async (s: string) => (fixtures as Record<string, unknown>)[s] ?? null),
    } as unknown as Connection;

    const progress: string[] = [];
    const r = await scanPayments(conn, RECIPIENT, { now: NOW, onProgress: (p) => progress.push(p.stage) });
    expect(conn.getSignaturesForAddress).toHaveBeenCalledTimes(2);
    expect(conn.getParsedTransaction).toHaveBeenCalledTimes(1);
    expect(r.payments).toHaveLength(1);
    expect(r.payments[0].amount).toBe(0.0001);
    expect(r.scannedTransactions).toBe(1);
    expect(r.truncated).toBe(false);
    expect(r.since).toBe(NOW - HISTORY_DAYS * 86400);
    expect(progress).toContain("transactions");
  });
});
