import type { ValuedPayment } from "./valuation";

/**
 * The example payslip shown on the home page. The prices and naira rates are
 * real: captured from CoinGecko through /api/value for these tokens at these
 * hours. The wallet, senders and signatures are examples, and the page says so.
 */
type Row = [symbol: string, mint: string, amount: number, blockTime: number, usd: number, local: number, fxRate: number, usdNow: number, from: string];

const ROWS: Row[] = [
  ["JUP", "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", 500, 1793536200, 127.87, 171913.39, 1344.4388, 98.91, "Bounty sponsor"],
  ["Bonk", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", 10_000_000, 1795165800, 21.93, 29671.06, 1352.9897, 19.13, "Client"],
  ["USDC", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", 250, 1796482800, 249.3, 338405.13, 1357.4213, 250.37, "Bounty sponsor"],
  ["SOL", "So11111111111111111111111111111111111111112", 1.5, 1796889600, 89.53, 122252.14, 1365.488, 86.8, "Client"],
];

export const SAMPLE_WALLET = "Example wallet";

export const SAMPLE_LINES: ValuedPayment[] = ROWS.map(([symbol, mint, amount, blockTime, usd, local, fxRate, usdNow, from], i) => ({
  id: `example-${i}:${mint}`,
  signature: `example-${i}`,
  blockTime,
  mint,
  amountRaw: String(amount),
  decimals: 0,
  amount,
  from,
  kind: "transfer",
  symbol,
  name: symbol,
  imageUrl: null,
  priceUsd: usd / amount,
  priceAt: blockTime,
  usd,
  fxRate,
  local,
  usdNow,
  includedByDefault: true,
  note: null,
}));
