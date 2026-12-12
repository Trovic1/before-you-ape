import type { Payment } from "./payments";
import type { ValuedPayment } from "./valuation";

/**
 * The example payslip on the home page: four payments to an example wallet.
 * The tokens and times are real, and so are the prices: NGN values below were
 * captured from CoinGecko through /api/value, and other currencies are priced
 * live the same way. The wallet, senders and signatures are examples, and the
 * page says so.
 */
type Row = [symbol: string, mint: string, decimals: number, amount: number, blockTime: number, from: string];

const ROWS: Row[] = [
  ["JUP", "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", 6, 500, 1793536200, "Bounty sponsor"],
  ["Bonk", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", 5, 10_000_000, 1795165800, "Client"],
  ["USDC", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", 6, 250, 1796482800, "Bounty sponsor"],
  ["SOL", "So11111111111111111111111111111111111111112", 9, 1.5, 1796889600, "Client"],
];

export const SAMPLE_WALLET = "Example wallet";

export const SAMPLE_PAYMENTS: Payment[] = ROWS.map(([, mint, decimals, amount, blockTime, from], i) => {
  const signature = `Example${i}`.padEnd(64, "1");
  return {
    id: `${signature}:${mint}`,
    signature,
    blockTime,
    mint,
    amountRaw: BigInt(Math.round(amount * 10 ** Math.min(decimals, 6))).toString() + "0".repeat(Math.max(0, decimals - 6)),
    decimals,
    amount,
    from,
    kind: "transfer",
  };
});

/** Captured CoinGecko values in NGN: [usd, local, fxRate, usdNow]. */
const NGN: [number, number, number, number][] = [
  [127.87, 171913.39, 1344.4388, 98.91],
  [21.93, 29671.06, 1352.9897, 19.13],
  [249.3, 338405.13, 1357.4213, 250.37],
  [89.53, 122252.14, 1365.488, 86.8],
];

export const SAMPLE_LINES_NGN: ValuedPayment[] = SAMPLE_PAYMENTS.map((p, i) => {
  const [usd, local, fxRate, usdNow] = NGN[i];
  return {
    ...p,
    symbol: ROWS[i][0],
    name: ROWS[i][0],
    imageUrl: null,
    priceUsd: usd / p.amount,
    priceAt: p.blockTime,
    usd,
    fxRate,
    local,
    usdNow,
    includedByDefault: true,
    note: null,
  };
});
