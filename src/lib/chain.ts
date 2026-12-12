import {
  PublicKey,
  type ConfirmedSignatureInfo,
  type Connection,
  type ParsedTransactionWithMeta,
} from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { paymentsIn, type Payment } from "./payments";

export const HISTORY_DAYS = 180;
/** Most signatures read per address. */
export const MAX_SIGNATURES_PER_ADDRESS = 1000;
/** Most transactions read per scan, newest first. */
export const MAX_TRANSACTIONS = 800;
/** Most token accounts whose history is read. */
export const MAX_TOKEN_ACCOUNTS = 150;
/** Transactions fetched at once. Free RPC plans allow about 10 requests a second. */
const TX_CONCURRENCY = 4;

/**
 * Accept every transaction format in use. web3.js v1 types stop at 0, but the
 * RPC parses version 1 transactions to the same JSON shape.
 */
export const MAX_TX_VERSION = 1 as unknown as 0;

export type ScanProgress = { stage: "signatures" | "transactions"; done: number; total: number };

export type ScanResult = {
  payments: Payment[];
  scannedTransactions: number;
  /** True when a cap was hit, so older payments may be missing. */
  truncated: boolean;
  since: number;
};

/** Signatures for `address` with blockTime >= since, newest first. */
export async function signaturesSince(
  conn: Connection,
  address: PublicKey,
  since: number,
  cap = MAX_SIGNATURES_PER_ADDRESS,
): Promise<{ sigs: ConfirmedSignatureInfo[]; truncated: boolean }> {
  const sigs: ConfirmedSignatureInfo[] = [];
  let before: string | undefined;
  while (sigs.length < cap) {
    const page = await withRetry(() =>
      conn.getSignaturesForAddress(address, { before, limit: Math.min(1000, cap - sigs.length) }),
    );
    if (page.length === 0) return { sigs, truncated: false };
    for (const s of page) {
      if (s.blockTime && s.blockTime < since) return { sigs, truncated: false };
      sigs.push(s);
    }
    if (page.length < 1000) return { sigs, truncated: false };
    before = page[page.length - 1].signature;
  }
  return { sigs, truncated: true };
}

/** Every token account the wallet owns now, under both token programs. */
export async function tokenAccountsOf(conn: Connection, owner: PublicKey): Promise<PublicKey[]> {
  const [classic, t22] = await Promise.all([
    withRetry(() => conn.getTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID })),
    withRetry(() => conn.getTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID })),
  ]);
  return [...classic.value, ...t22.value].map((a) => a.pubkey);
}

function isRateLimit(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /429|too many requests|rate limit/i.test(msg);
}

/** Retry `fn` with exponential backoff when the RPC rate-limits us. */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 6, baseMs = 500): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i >= attempts - 1 || !isRateLimit(e)) throw e;
      await new Promise((r) => setTimeout(r, baseMs * 2 ** i));
    }
  }
}

/** Run `fn` over items with at most `limit` in flight. */
async function pooled<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

/**
 * Incoming payments to `owner` in the last HISTORY_DAYS, newest first.
 * Reads the wallet's own history and the history of each token account it
 * owns, because a token transfer often touches only the token account.
 */
export async function scanPayments(
  conn: Connection,
  owner: string,
  opts: { now?: number; onProgress?: (p: ScanProgress) => void } = {},
): Promise<ScanResult> {
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const report = opts.onProgress ?? (() => {});
  const ownerKey = new PublicKey(owner);
  const since = now - HISTORY_DAYS * 24 * 3600;
  let truncated = false;

  const tokenAccounts = await tokenAccountsOf(conn, ownerKey);
  if (tokenAccounts.length > MAX_TOKEN_ACCOUNTS) truncated = true;
  const addresses = [ownerKey, ...tokenAccounts.slice(0, MAX_TOKEN_ACCOUNTS)];

  let listed = 0;
  report({ stage: "signatures", done: 0, total: addresses.length });
  const lists = await pooled(addresses, 2, async (a) => {
    const r = await signaturesSince(conn, a, since);
    report({ stage: "signatures", done: ++listed, total: addresses.length });
    return r;
  });
  const bySig = new Map<string, ConfirmedSignatureInfo>();
  for (const l of lists) {
    if (l.truncated) truncated = true;
    for (const s of l.sigs) if (!s.err && (s.blockTime ?? 0) <= now) bySig.set(s.signature, s);
  }

  let sigs = [...bySig.values()].sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0));
  if (sigs.length > MAX_TRANSACTIONS) {
    sigs = sigs.slice(0, MAX_TRANSACTIONS);
    truncated = true;
  }

  let fetched = 0;
  report({ stage: "transactions", done: 0, total: sigs.length });
  const txs = await pooled(sigs, TX_CONCURRENCY, async (sig) => {
    const tx = (await withRetry(() =>
      conn.getParsedTransaction(sig.signature, { maxSupportedTransactionVersion: MAX_TX_VERSION, commitment: "confirmed" }),
    )) as ParsedTransactionWithMeta | null;
    report({ stage: "transactions", done: ++fetched, total: sigs.length });
    return tx;
  });

  const payments = txs.flatMap((tx, i) => paymentsIn(tx, owner, sigs[i].signature));
  payments.sort((a, b) => b.blockTime - a.blockTime);
  return { payments, scannedTransactions: sigs.length, truncated, since };
}
