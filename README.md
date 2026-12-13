# Paystub

**Proof of pay for people paid in crypto.** Turn a Solana wallet into a payslip in your own currency, priced by CoinGecko and stamped on Solana so anyone can check it.

[Live app](https://paystub-sol.vercel.app) · [How it works](#how-coingecko-api-is-used) · [Run it locally](#run-it)

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white) ![Solana](https://img.shields.io/badge/Solana-mainnet-9945FF?logo=solana&logoColor=white) ![CoinGecko API](https://img.shields.io/badge/Data-CoinGecko%20API-8DC63F) ![License: MIT](https://img.shields.io/badge/License-MIT-blue)

## Why

Freelancers, bounty winners and grantees paid on Solana still have to prove an income to a landlord, a bank or a visa office, in their own currency. Paystub turns a wallet into a payslip:

1. **Paste a wallet.** It finds every payment that came in over the last 3 or 6 months. Swaps, transfers from yourself and dust spam are set aside, each with the reason, and you can tick any of them back in.
2. **Every payment is priced at the hour it arrived**, then converted at that day's rate into any of 45 currencies (naira, euro, yen, pound, franc, peso, rupee and more). Your currency is picked up from your browser, and you can change it.
3. **You get a payslip:** totals, monthly average, months with income, payers (you can name them), every payment linked to its transaction. Download it as an A4 PDF or a CSV.
4. **Stamp it on Solana.** You sign one memo transaction holding the payslip's fingerprint. The PDF carries a link that anyone can open to rebuild the payslip from the blockchain and CoinGecko and see it matches.

It is proof of income received, not tax advice.

**Live:** https://paystub-sol.vercel.app

| Home | Payslip |
| --- | --- |
| ![Home page](docs/screenshots/home.png) | ![A payslip in Nigerian naira](docs/screenshots/payslip.png) |
| **The A4 PDF** | **On a phone** |
| ![The printed payslip](docs/screenshots/pdf.png) | ![Home page on a phone](docs/screenshots/phone.png) |

## How CoinGecko API is used

All calls run on the server (`src/server/`); the key never reaches the browser.

| Endpoint | What for |
| --- | --- |
| `/onchain/networks/solana/tokens/multi/{addresses}` | Token names, symbols, today's price and the token's CoinGecko coin id, up to 30 tokens per call |
| `/coins/{id}/market_chart/range` | For listed coins (SOL, USDC, USDT, JUP...), the coin's own hourly USD price, fetched in fixed 60-day blocks so each payment gets the price of the hour it landed |
| `/onchain/networks/solana/tokens/{address}/pools` | For long-tail tokens with no coin id, the most liquid pools |
| `/onchain/networks/solana/pools/{pool}/ohlcv/hour` | Hourly pool candles for those long-tail tokens, falling back across pools and never using a pool younger than the payment |
| `/coins/usd-coin/market_chart/range` | USDC in the chosen currency and in USD by day, which gives that day's exchange rate |
| `/simple/supported_vs_currencies` | Used once to choose the 45 national currencies offered |

Why listed coins skip the pools: USDC's top Solana pools by reported liquidity turned out to be days-old scam pools with faked reserves, which priced USDC near zero. A coin's own price history can't be gamed that way, so pools are only used where nothing better exists.

A payment with no trustworthy price says "No price" and is left out of totals; nothing is guessed. Responses are cached with Next.js `use cache` (closed candles forever, open ones for minutes), so repeat scans and the public check page cost little.

## How Solana is used

- **Reading:** the wallet's history is read in the visitor's browser through a small relay (`/api/rpc`) that forwards only read methods and the one send method, to a private RPC.
- **Finding income:** `src/lib/payments.ts` reads balance changes in each transaction: tokens or SOL in, nothing out, not a swap.
- **Stamping:** the owner signs a Memo program transaction: `paystub:v1 f=<sha256> c=<currency> p=<days> t=<end> l=<local total> u=<usd cents> n=<count>`. The fingerprint covers chain facts only (wallet, period, and each counted payment's signature, mint, raw amount and time), so it can be checked for as long as Solana exists.
- **Checking:** `/v/<signature>` reads the stamp, confirms the wallet that signed it is the wallet it covers, reads the payments again, compares the fingerprint, and re-prices the totals with CoinGecko (within 2%, since a candle can be revised).

## Run it

Needs Node.js 22+ and pnpm.

```bash
pnpm install
cp .env.example .env.local   # then fill in the values
pnpm dev
```

| Variable | |
| --- | --- |
| `COINGECKO_API_KEY` | A CoinGecko API key |
| `COINGECKO_PLAN` | `demo` or `pro` |
| `SOLANA_RPC_URL` | A Solana mainnet RPC URL (server only), e.g. Helius |
| `NEXT_PUBLIC_SITE_URL` | Where the site lives, for links |

```bash
pnpm test        # domain logic: pricing, payments, valuation, fingerprint, CSV
pnpm lint
pnpm typecheck
```

## Project structure

```
src/
  app/            pages: home, payslip (/w/[address]), public check (/v/[signature]), API routes
  components/     payslip screen, PDF layout, stamp button, currency picker
  lib/            pure, tested logic: payments, pricing, valuation, statement, fingerprint
  lib/coingecko/  typed CoinGecko client with zod schemas
  server/         server-only wiring: API key, caching
docs/screenshots/ images used in this README
```

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, `@solana/web3.js`, the Solana wallet adapter, zod and Vitest. Price data provided by [CoinGecko](https://www.coingecko.com).

## License

[MIT](LICENSE)
