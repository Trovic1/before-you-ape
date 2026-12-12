@AGENTS.md

# Paystub: a payslip for people paid in crypto

Built for the Superteam x CoinGecko Long Tail hackathon, Consumer Apps track.
Submission deadline: Dec 15 2026, 23:59 UTC. Solo build on a low-powered PC:
keep dependencies light and never leave long-running processes (dev servers,
watchers) going. (The repo is still named before-you-ape, from an earlier idea.)

## What the app does

Someone paid onchain (Superteam bounties, grants, freelance work) pastes or
connects a Solana wallet. The app:

1. Finds incoming payments from the last 180 days: transactions where the wallet
   received tokens or SOL and sent nothing back. Swaps are excluded; users can
   untick anything that is not income.
2. Values each payment at the hour it arrived, in USD and a local currency
   (any of the 45 national currencies CoinGecko prices USDC in, auto-detected
   from the browser; e.g. NGN, EUR, JPY, CHF), using CoinGecko onchain pool candles for long-tail
   tokens and USDC's price in that currency for the exchange rate. Shows
   today's value next to it.
3. Builds a monthly statement (totals by month, token and sender, each line
   linking to its transaction) that downloads as a PDF.
4. Anchors the statement: the owner signs a Memo transaction holding the
   statement's SHA-256 fingerprint, and a verify page rebuilds the statement
   from the chain and CoinGecko and checks it matches.

It is proof of income, not tax advice.

## Code layout

- `src/lib/coingecko/`: typed CoinGecko client (injectable fetch, zod schemas).
- `src/lib/pricing.ts`: price-at-time and exchange-rate logic, pure and tested.
- `src/lib/__fixtures__/`: real API responses for tests. Never put keys here.
- `src/server/`: server-only wiring (env, `use cache` wrappers).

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
  `SOLANA_RPC_URL` (server only; the browser reaches it through `/api/rpc`),
  `NEXT_PUBLIC_SITE_URL`.
- **Never invent data.** A payment with no trustworthy price shows "No price"
  and is left out of totals, never guessed. No mock data in production code paths.
- **Attribution:** every screen that shows CoinGecko data shows "Data provided
  by CoinGecko" linked to https://www.coingecko.com, close to the data.
- **Plain English** in the UI. Any crypto term gets a one-line explanation.
  Mobile first: 375px wide must look good.
- **Domain logic** lives in `src/lib` as small typed functions with Vitest tests.
- **After each task:** run `pnpm lint`, `pnpm typecheck` and `pnpm test`, fix
  failures, commit with a clear message, and give a 3-line summary.

## Design workflow (the owner's standing rule for every website)

Follow Joanna Stoffregen's "9 Claude skills for websites" process on every page:

- **Skills:** Frontend Design (anthropics/skills), Taste (design-taste-frontend),
  Impeccable, UI UX Pro Max for the look; GSAP skills and Emil Kowalski's skills
  for motion; Three.js skills, ThreeUI and Meng To's Skills only where 3D or a
  special effect earns its place.
- **Before code:** write a short design plan (one display font and one body
  font, 4 to 6 colours, each section's layout, the ONE moment that should feel
  special, and a reference site studied for feel, not copied). Show it and wait
  for the owner's OK.
- **Rules:** real images or clear placeholders; no made-up logos, numbers or
  reviews; animation only where it adds something, respecting "reduce motion";
  must look good on a phone.
- **After building:** review with Impeccable, fix what it finds, and show
  screenshots at desktop and phone width. Check reduce motion before sharing.
