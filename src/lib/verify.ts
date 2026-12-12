import type { ParsedTransactionWithMeta } from "@solana/web3.js";
import { MEMO_PROGRAM_ID, parseMemo, type Stamp } from "./anchor";

export type StampTx = { stamp: Stamp; owner: string; stampedAt: number | null };

/**
 * Reads an Earned stamp from a parsed transaction: the memo must be ours and the
 * wallet that paid for and signed it is the payslip's owner.
 */
export function readStampTx(tx: ParsedTransactionWithMeta | null): StampTx | null {
  if (!tx || tx.meta?.err) return null;
  const keys = tx.transaction.message.accountKeys;
  const payer = keys[0];
  if (!payer?.signer) return null;
  for (const ix of tx.transaction.message.instructions) {
    const programId = ix.programId.toBase58();
    if (programId !== MEMO_PROGRAM_ID) continue;
    const text = "parsed" in ix && typeof ix.parsed === "string" ? ix.parsed : null;
    const stamp = text ? parseMemo(text) : null;
    if (stamp) return { stamp, owner: payer.pubkey.toBase58(), stampedAt: tx.blockTime ?? null };
  }
  return null;
}
