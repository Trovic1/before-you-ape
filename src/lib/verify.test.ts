import { PublicKey, type ParsedTransactionWithMeta } from "@solana/web3.js";
import { describe, expect, it } from "vitest";
import { MEMO_PROGRAM_ID, buildMemo } from "./anchor";
import { readStampTx } from "./verify";

const OWNER = "GG1F51rf5Hw2nVcNyBiyxREGRMx59NBbxeeAYafQeJcv";
const memo = buildMemo({ facts: "cd".repeat(32), currency: "eur", period: 90, to: 1797000000, totalLocal: 1234, totalUsdCents: 140000, count: 3 });

function tx(over: { memo?: string; program?: string; signer?: boolean; err?: unknown } = {}) {
  return {
    blockTime: 1797000100,
    meta: { err: over.err ?? null },
    transaction: {
      message: {
        accountKeys: [{ pubkey: new PublicKey(OWNER), signer: over.signer ?? true, writable: true }],
        instructions: [{ programId: new PublicKey(over.program ?? MEMO_PROGRAM_ID), program: "spl-memo", parsed: over.memo ?? memo }],
      },
    },
  } as unknown as ParsedTransactionWithMeta;
}

describe("readStampTx", () => {
  it("reads the stamp and its owner", () => {
    expect(readStampTx(tx())).toMatchObject({ owner: OWNER, stampedAt: 1797000100, stamp: { currency: "eur", period: 90, count: 3 } });
  });

  it("rejects failed, foreign or unsigned transactions", () => {
    expect(readStampTx(null)).toBeNull();
    expect(readStampTx(tx({ err: { InstructionError: [0, "x"] } }))).toBeNull();
    expect(readStampTx(tx({ memo: "gm" }))).toBeNull();
    expect(readStampTx(tx({ program: "11111111111111111111111111111111" }))).toBeNull();
    expect(readStampTx(tx({ signer: false }))).toBeNull();
  });
});
