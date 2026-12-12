import type { ParsedTransactionWithMeta, TokenBalance } from "@solana/web3.js";

/** Native SOL is reported under the wrapped SOL mint so it prices like any token. */
export const SOL_MINT = "So11111111111111111111111111111111111111112";
export const SOL_DECIMALS = 9;
/** Rent for up to a few new token accounts, paid by the wallet when it claims. */
const MAX_CLAIM_RENT_LAMPORTS = 10_000_000n; // 0.01 SOL

export type Payment = {
  /** `${signature}:${mint}`, unique per line. */
  id: string;
  signature: string;
  blockTime: number;
  mint: string;
  /** Raw integer amount as a string, so nothing is lost to floating point. */
  amountRaw: string;
  decimals: number;
  /** Human amount, for display and valuation. */
  amount: number;
  /** Who paid, best guess: the account whose balance of this token fell most. */
  from: string | null;
  /** "transfer": someone else sent it. "claim": the wallet signed to collect it. */
  kind: "transfer" | "claim";
};

function keyString(k: unknown): string {
  if (typeof k === "string") return k;
  if (k && typeof k === "object" && "pubkey" in k) return String((k as { pubkey: unknown }).pubkey);
  return String(k);
}

type MintDelta = { delta: bigint; decimals: number };

/** Change in `owner`'s balance of each mint across the transaction. */
function tokenDeltasFor(owner: string, pre: TokenBalance[], post: TokenBalance[]): Map<string, MintDelta> {
  const out = new Map<string, MintDelta>();
  const add = (b: TokenBalance, sign: 1n | -1n) => {
    if (b.owner !== owner) return;
    const cur = out.get(b.mint) ?? { delta: 0n, decimals: b.uiTokenAmount.decimals };
    cur.delta += sign * BigInt(b.uiTokenAmount.amount);
    out.set(b.mint, cur);
  };
  pre.forEach((b) => add(b, -1n));
  post.forEach((b) => add(b, 1n));
  return out;
}

/** The owner (other than `owner`) whose balance of `mint` fell the most. */
function tokenSender(owner: string, mint: string, pre: TokenBalance[], post: TokenBalance[]): string | null {
  const byAccount = new Map<number, { owner: string | undefined; delta: bigint }>();
  for (const b of pre) {
    if (b.mint !== mint) continue;
    byAccount.set(b.accountIndex, { owner: b.owner, delta: -BigInt(b.uiTokenAmount.amount) });
  }
  for (const b of post) {
    if (b.mint !== mint) continue;
    const cur = byAccount.get(b.accountIndex) ?? { owner: b.owner, delta: 0n };
    cur.delta += BigInt(b.uiTokenAmount.amount);
    cur.owner ??= b.owner;
    byAccount.set(b.accountIndex, cur);
  }
  let best: { owner: string; delta: bigint } | null = null;
  for (const v of byAccount.values()) {
    if (!v.owner || v.owner === owner || v.delta >= 0n) continue;
    if (!best || v.delta < best.delta) best = { owner: v.owner, delta: v.delta };
  }
  return best?.owner ?? null;
}

function toAmount(raw: bigint, decimals: number): number {
  return Number(raw) / 10 ** decimals;
}

/**
 * The incoming payments `owner` received in `tx`, or [] when the transaction is
 * not income: failed, the wallet sent anything out (a swap, a transfer), or the
 * wallet signed and only got SOL back (closing accounts, unstaking, refunds).
 */
export function paymentsIn(tx: ParsedTransactionWithMeta | null, owner: string, signature: string): Payment[] {
  if (!tx || !tx.meta || tx.meta.err || !tx.blockTime) return [];
  const { meta } = tx;
  const keys = tx.transaction.message.accountKeys;
  const keyList = keys.map(keyString);
  const ownerIndex = keyList.indexOf(owner);
  const ownerSigned = ownerIndex >= 0 && Boolean(keys[ownerIndex]?.signer);
  const feePayer = keyList[0] ?? null;

  // SOL change, ignoring the fee if the owner paid it.
  let solDelta = 0n;
  if (ownerIndex >= 0) {
    solDelta = BigInt(meta.postBalances[ownerIndex]) - BigInt(meta.preBalances[ownerIndex]);
    if (ownerIndex === 0) solDelta += BigInt(meta.fee);
  }

  const pre = meta.preTokenBalances ?? [];
  const post = meta.postTokenBalances ?? [];
  const tokenDeltas = tokenDeltasFor(owner, pre, post);

  // Any token going out means this is not a plain payment in (a swap, a send).
  for (const d of tokenDeltas.values()) if (d.delta < 0n) return [];
  const gainedTokens = [...tokenDeltas.entries()].filter(([, d]) => d.delta > 0n);
  if (ownerSigned && gainedTokens.length === 0) return [];

  // SOL going out is only allowed as the rent for a new token account when the
  // wallet signs to claim tokens.
  if (solDelta < 0n && !(ownerSigned && -solDelta <= MAX_CLAIM_RENT_LAMPORTS)) return [];

  const kind: Payment["kind"] = ownerSigned ? "claim" : "transfer";
  const out: Payment[] = [];
  for (const [mint, d] of gainedTokens) {
    out.push({
      id: `${signature}:${mint}`,
      signature,
      blockTime: tx.blockTime,
      mint,
      amountRaw: d.delta.toString(),
      decimals: d.decimals,
      amount: toAmount(d.delta, d.decimals),
      from: tokenSender(owner, mint, pre, post) ?? (feePayer !== owner ? feePayer : null),
      kind,
    });
  }
  if (solDelta > 0n && !ownerSigned) {
    out.push({
      id: `${signature}:${SOL_MINT}`,
      signature,
      blockTime: tx.blockTime,
      mint: SOL_MINT,
      amountRaw: solDelta.toString(),
      decimals: SOL_DECIMALS,
      amount: toAmount(solDelta, SOL_DECIMALS),
      from: feePayer !== owner ? feePayer : null,
      kind,
    });
  }
  return out;
}
