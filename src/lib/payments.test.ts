import { describe, expect, it } from "vitest";
import type { ParsedTransactionWithMeta } from "@solana/web3.js";
import { paymentsIn, SOL_MINT } from "./payments";
import fixtures from "./__fixtures__/txs-usdc.json";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const TRANSFER_SIG = "4v3ydydyphHwWNZSTh74UVAoGmC4JxfsM37mDg8eThYEuv83QDKNvVR3DacrXvGFQFFh3Q2MTkHMDKCvQ2RtUAxb";
const SWAP_SIG = "rQbVzWR8SnhRoFZ6oLmP8qdYYMvkB553iWKp4QYdBMWEfesfuPWbT9c668ZvT5nnLxrXiXA4PGbDYgcATfToJ1H";
const real = fixtures as unknown as Record<string, ParsedTransactionWithMeta>;

describe("paymentsIn on real mainnet transactions", () => {
  it("finds a plain USDC transfer to the recipient", () => {
    const [p, ...rest] = paymentsIn(real[TRANSFER_SIG], "GG1F51rf5Hw2nVcNyBiyxREGRMx59NBbxeeAYafQeJcv", TRANSFER_SIG);
    expect(rest).toHaveLength(0);
    expect(p).toMatchObject({
      mint: USDC,
      amountRaw: "100",
      decimals: 6,
      amount: 0.0001,
      from: "5odCRSqzYPLuMxfsD8T8S9wRsCkC7P1kVD1L8xk72vJR",
      kind: "transfer",
      blockTime: 1797058335,
    });
  });

  it("is not income for the sender", () => {
    expect(paymentsIn(real[TRANSFER_SIG], "5odCRSqzYPLuMxfsD8T8S9wRsCkC7P1kVD1L8xk72vJR", TRANSFER_SIG)).toEqual([]);
  });

  it("is not income for a wallet that swapped into USDC (version 1 transaction)", () => {
    expect(paymentsIn(real[SWAP_SIG], "12y22NrWKkEM7evms59xr8VFcBoLu1aqspmtv77DQXv2", SWAP_SIG)).toEqual([]);
  });

  it("marks a gain the wallet signed for itself as a claim, not a transfer", () => {
    const payer = "FHpcNS"; // prefix only; find the real fee payer
    const tx = real[SWAP_SIG];
    const key = tx.transaction.message.accountKeys[0] as unknown as { pubkey: string };
    expect(key.pubkey.startsWith(payer)).toBe(true);
    const out = paymentsIn(tx, key.pubkey, SWAP_SIG);
    expect(out.every((p) => p.kind === "claim")).toBe(true);
  });

  it("ignores wallets the transaction never touched", () => {
    expect(paymentsIn(real[TRANSFER_SIG], "11111111111111111111111111111111", TRANSFER_SIG)).toEqual([]);
  });
});

/** A minimal parsed transaction for hand-made cases. */
function tx(opts: {
  keys: Array<{ pubkey: string; signer?: boolean }>;
  pre: number[];
  post: number[];
  fee?: number;
  preTok?: Array<{ i: number; mint: string; owner: string; amount: string }>;
  postTok?: Array<{ i: number; mint: string; owner: string; amount: string }>;
  err?: unknown;
}): ParsedTransactionWithMeta {
  const bal = (b: { i: number; mint: string; owner: string; amount: string }) => ({
    accountIndex: b.i,
    mint: b.mint,
    owner: b.owner,
    uiTokenAmount: { amount: b.amount, decimals: 6, uiAmount: null, uiAmountString: "" },
  });
  return {
    blockTime: 1_790_000_000,
    slot: 1,
    meta: {
      err: opts.err ?? null,
      fee: opts.fee ?? 5000,
      preBalances: opts.pre,
      postBalances: opts.post,
      preTokenBalances: (opts.preTok ?? []).map(bal),
      postTokenBalances: (opts.postTok ?? []).map(bal),
      innerInstructions: [],
      logMessages: [],
    },
    transaction: {
      signatures: ["sig"],
      message: {
        accountKeys: opts.keys.map((k) => ({ pubkey: k.pubkey, signer: Boolean(k.signer), writable: true })),
        instructions: [],
        recentBlockhash: "x",
      },
    },
  } as unknown as ParsedTransactionWithMeta;
}

describe("paymentsIn on hand-made cases", () => {
  const ME = "Me1111111111111111111111111111111111111111";
  const PAYER = "Payer111111111111111111111111111111111111";

  it("finds an incoming SOL transfer", () => {
    const out = paymentsIn(
      tx({ keys: [{ pubkey: PAYER, signer: true }, { pubkey: ME }], pre: [5e9, 1e9], post: [3e9 - 5000, 3e9] }),
      ME,
      "sig",
    );
    expect(out).toEqual([
      expect.objectContaining({ mint: SOL_MINT, amountRaw: "2000000000", amount: 2, from: PAYER, kind: "transfer" }),
    ]);
  });

  it("skips failed transactions", () => {
    const t = tx({ keys: [{ pubkey: PAYER, signer: true }, { pubkey: ME }], pre: [5e9, 0], post: [4e9, 1e9], err: { x: 1 } });
    expect(paymentsIn(t, ME, "sig")).toEqual([]);
  });

  it("skips SOL the wallet got back from its own transaction (closing accounts)", () => {
    const t = tx({ keys: [{ pubkey: ME, signer: true }], pre: [1e9], post: [1e9 + 2_039_280 - 5000] });
    expect(paymentsIn(t, ME, "sig")).toEqual([]);
  });

  it("counts a signed token claim that paid rent for the new token account", () => {
    const t = tx({
      keys: [{ pubkey: ME, signer: true }, { pubkey: "Ata" }, { pubkey: "Vault" }],
      pre: [1e9, 0, 0],
      post: [1e9 - 2_039_280 - 5000, 2_039_280, 0],
      preTok: [{ i: 2, mint: "MINT", owner: "Streamer", amount: "1000" }],
      postTok: [
        { i: 1, mint: "MINT", owner: ME, amount: "400" },
        { i: 2, mint: "MINT", owner: "Streamer", amount: "600" },
      ],
    });
    expect(paymentsIn(t, ME, "sig")).toEqual([
      expect.objectContaining({ mint: "MINT", amountRaw: "400", from: "Streamer", kind: "claim" }),
    ]);
  });

  it("does not count a token received while another token left (a swap)", () => {
    const t = tx({
      keys: [{ pubkey: ME, signer: true }],
      pre: [1e9],
      post: [1e9 - 5000],
      preTok: [{ i: 1, mint: "A", owner: ME, amount: "100" }],
      postTok: [
        { i: 1, mint: "A", owner: ME, amount: "0" },
        { i: 2, mint: "B", owner: ME, amount: "50" },
      ],
    });
    expect(paymentsIn(t, ME, "sig")).toEqual([]);
  });

  it("keeps large raw amounts exact", () => {
    const t = tx({
      keys: [{ pubkey: PAYER, signer: true }],
      pre: [1e9],
      post: [1e9 - 5000],
      preTok: [{ i: 1, mint: "M", owner: PAYER, amount: "123456789012345678901" }],
      postTok: [
        { i: 1, mint: "M", owner: PAYER, amount: "0" },
        { i: 2, mint: "M", owner: ME, amount: "123456789012345678901" },
      ],
    });
    expect(paymentsIn(t, ME, "sig")[0].amountRaw).toBe("123456789012345678901");
  });
});
