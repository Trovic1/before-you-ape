@AGENTS.md

# Before You Ape

Built for the Superteam x CoinGecko Long Tail hackathon, Consumer Apps track.
Submission deadline: Dec 15 2026, 23:59 UTC. Solo build on a low-powered PC:
keep dependencies light and never leave long-running processes (dev servers,
watchers) going.

## What the app does

A new crypto user pastes a Solana token address (or connects their wallet) and
gets one verdict, LOOKS OK / BE CAREFUL / AVOID, with 3 to 6 plain-English
reasons, every one backed by real data. Then they can swap through Jupiter with
a price-impact warning, or share the verdict.

## Rules

- **Stack:** Next.js App Router (v16, `cacheComponents` on), TypeScript strict,
  Tailwind v4, pnpm, `@solana/web3.js` v1, `@solana/spl-token`, Solana wallet
  adapter (Wallet Standard autodetect, no `@solana/wallet-adapter-wallets`),
  zod, Vitest. No database.
- **Next.js 16 differs from older versions.** Before writing routing, data
  fetching or caching code, read the matching guide in
  `node_modules/next/dist/docs/`.
- **Secrets:** all CoinGecko calls run on the server. The key comes from env, is
  never sent to the browser, never hardcoded, never logged. `.env*.local` is
  gitignored. `.env.example` lists variable names with empty values.
- **Env vars:** `COINGECKO_API_KEY`, `COINGECKO_PLAN` (`demo` or `pro`),
  `SOLANA_RPC_URL`, `NEXT_PUBLIC_SOLANA_RPC_URL`, `NEXT_PUBLIC_SITE_URL`.
- **Never invent data.** A missing or null field shows "Unknown" and counts
  neither for nor against the token. No mock data in production code paths.
- **Attribution:** every screen that shows CoinGecko data shows "Data provided
  by CoinGecko" linked to https://www.coingecko.com, close to the data.
- **Plain English** in the UI. Any crypto term gets a one-line explanation.
  Mobile first: 375px wide must look good.
- **Domain logic** lives in `src/lib` as small typed functions with Vitest tests.
- **After each task:** run `pnpm lint`, `pnpm typecheck` and `pnpm test`, fix
  failures, commit with a clear message, and give a 3-line summary.
