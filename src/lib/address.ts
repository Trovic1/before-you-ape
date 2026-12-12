import { PublicKey } from "@solana/web3.js";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** True when the string is a valid base58-encoded 32-byte Solana public key. */
export function isSolanaAddress(value: string): boolean {
  const trimmed = value.trim();
  if (!BASE58.test(trimmed)) return false;
  try {
    return new PublicKey(trimmed).toBase58() === trimmed;
  } catch {
    return false;
  }
}
