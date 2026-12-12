import { AddressForm } from "@/components/address-form";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { FaqCards, type Faq } from "@/components/faq-cards";
import { PayslipSheet } from "@/components/payslip-sheet";
import { Reveal } from "@/components/reveal";
import { Stamp } from "@/components/stamp";
import { formatAmount, formatMoney, formatMonth, formatTime } from "@/lib/format";
import { SAMPLE_LINES, SAMPLE_WALLET } from "@/lib/sample";
import { buildStatement } from "@/lib/statement";
import { CURRENCIES } from "@/lib/valuation";

const sample = buildStatement(SAMPLE_LINES);

/** A torn-receipt bottom edge as a clip-path polygon. */
function zigzag(teeth: number, depth = 10) {
  const pts = ["0 0", "100% 0"];
  for (let i = teeth; i >= 0; i--) {
    const x = (i / teeth) * 100;
    pts.push(`${x}% calc(100% - ${i % 2 ? depth : 0}px)`);
  }
  return `polygon(${pts.join(", ")})`;
}

const steps: [string, string][] = [
  ["Paste the wallet you get paid to", "5 sec"],
  ["Find every payment in 180 days", "about 1 min"],
  ["Price each one at the hour it landed", "seconds"],
  ["Turn dollars into naira, that day's rate", "instant"],
  ["Untick anything that wasn't income", "your call"],
  ["Download the PDF, stamp it on Solana", "one signature"],
];

const faqs: Faq[] = [
  {
    q: "Is this tax advice?",
    a: "No. It is a record of what arrived in your wallet and what it was worth that hour. Ask an accountant how to declare it.",
  },
  {
    q: "Do you need my keys?",
    a: "No. Reading your payments needs only your public address. Stamping asks your wallet to sign one small note on Solana, which costs a fraction of a cent and moves no money.",
  },
  {
    q: "Why six months?",
    a: "Landlords, banks and visa offices usually ask for three to six months of statements. It is also as far back as our hourly price data goes.",
  },
  {
    q: "How does a landlord check it?",
    a: "The PDF carries a link. It rebuilds your payslip from Solana and CoinGecko in their browser and checks the fingerprint matches the one you stamped. If one number was edited, it won't match.",
  },
  {
    q: "Which tokens count?",
    a: "SOL and any token that trades in a Solana pool CoinGecko tracks. Swaps and money you sent yourself are left out, and so are payments under $1, which are usually spam. You can tick any of them back in.",
  },
  {
    q: "What does it cost?",
    a: "Nothing. Stamping costs the Solana network fee, about a thousandth of a cent.",
  },
];

const band = [
  "USDC",
  "₦ Naira",
  "SOL",
  "₹ Rupee",
  "JUP",
  "₱ Peso",
  "BONK",
  "R Rand",
  "PYTH",
  "R$ Real",
  "JTO",
  "€ Euro",
  "WIF",
  "₴ Hryvnia",
];

export default function Home() {
  const months = [...sample.byMonth].reverse();
  const maxMonth = Math.max(...months.map((m) => m.local ?? 0));
  const jup = SAMPLE_LINES[0];
  return (
    <div className="flex flex-1 flex-col">
      <Reveal />

      {/* Hero: blue field over a black band; the payslip straddles the seam. */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="bg-blue pb-16 lg:pb-40">
          <SiteHeader tone="blue" />
          <div className="px-[var(--margin)] pt-8 lg:pt-10">
            <h1 className="display text-[clamp(4.5rem,15.5vw,15rem)] uppercase">
              Proof <span className="normal-case italic">of</span> pay
            </h1>
            <div className="mt-10 grid gap-10 lg:mt-12 lg:grid-cols-12">
              <div className="lg:col-span-6" id="start">
                <p className="max-w-[30ch] text-[clamp(1.375rem,1.1rem+0.9vw,1.875rem)] leading-snug">
                  Six months of Solana payments, valued in naira on the day you were paid.
                </p>
                <div className="mt-8 max-w-xl">
                  <AddressForm tone="blue" />
                  <p className="mt-3 text-[16px] text-white/85">Read-only. Nothing to sign to see your payslip.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="px-[var(--margin)] pb-14 pt-0 lg:min-h-[420px] lg:pt-10">
          <p className="max-w-[34ch] pt-10 text-[18px] text-white/85 lg:pt-0">
            For bounty winners, grantees and freelancers paid in crypto, who still have to prove an income in naira.
          </p>
          <ul className="mt-10 flex max-w-[52ch] flex-col gap-4 text-[18px] lg:max-w-[46%]">
            <li>
              <span className="font-semibold">Read from Solana.</span>{" "}
              <span className="text-white/85">Every payment links to its transaction.</span>
            </li>
            <li>
              <span className="font-semibold">Priced by CoinGecko.</span>{" "}
              <span className="text-white/85">The token&apos;s price in the hour it landed, and that day&apos;s naira rate.</span>
            </li>
            <li>
              <span className="font-semibold">Stamped by you.</span>{" "}
              <span className="text-white/85">One signature puts its fingerprint on Solana, so nobody can edit it.</span>
            </li>
          </ul>
        </div>
        {/* The example payslip: crosses the seam on desktop, sits under the form on a phone. */}
        <div className="relative mx-[var(--margin)] -mt-6 mb-14 sm:ml-auto sm:mr-[calc(var(--margin)+16px)] sm:max-w-[460px] lg:absolute lg:bottom-14 lg:right-[calc(var(--margin)+24px)] lg:m-0 lg:w-[440px]">
          <div className="mx-2 rotate-[2deg] sm:mx-0 lg:rotate-[5deg]">
            <div className="shutter overflow-hidden">
              <PayslipSheet
                lines={SAMPLE_LINES}
                currency="ngn"
                holder={SAMPLE_WALLET}
                stamp={<Stamp bottom="Example" className="[animation-delay:1.3s]" />}
              />
            </div>
          </div>
        </div>
      </section>

      <main className="flex flex-col">
        {/* Showcase: real pieces of the product, swipeable. */}
        <section aria-labelledby="shows" className="bg-navy py-28 text-white lg:py-40">
          <div className="px-[var(--margin)]">
            <h2 id="shows" data-reveal="0" className="display max-w-[16ch] text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]">
              Every line has a receipt
            </h2>
            <p data-reveal="1" className="mt-6 max-w-[46ch] text-[18px] text-white/90">
              Each payment links to its Solana transaction and to the price CoinGecko had for that token, at that
              hour. Nothing is rounded into a guess.
            </p>
          </div>
          <ul className="mt-14 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-[var(--margin)] px-[var(--margin)] pb-4 [scrollbar-width:thin] md:grid md:grid-cols-2 md:overflow-visible xl:grid-cols-4">
            <li data-reveal="0" className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none">
              <div data-ui className="h-[300px] bg-paper p-6 text-ink">
                <p className="text-[16px] font-semibold">By month, in naira</p>
                <div className="mt-6 flex h-[180px] items-end gap-6">
                  {months.map((m) => (
                    <div key={m.key} className="flex flex-1 flex-col items-center justify-end gap-2">
                      <span className="text-[14px] tabular">{formatMoney(m.local, "ngn")}</span>
                      <div className="w-full bg-blue" style={{ height: `${((m.local ?? 0) / maxMonth) * 120}px` }} />
                      <span className="text-[13px] text-muted">{formatMonth(m.key)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <h3 className="mt-4 text-[18px] font-semibold">Totals by month, token and sender</h3>
            </li>
            <li data-reveal="1" className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none">
              <div data-ui className="h-[300px] bg-paper p-6 text-ink">
                <p className="text-[16px] font-semibold">
                  {formatAmount(jup.amount)} {jup.symbol} received
                </p>
                <p className="mt-1 text-[14px] text-muted">{formatTime(jup.blockTime)}</p>
                <dl className="mt-6 grid grid-cols-[1fr_auto] gap-y-3 text-[16px] tabular">
                  <dt className="text-muted">Price that hour</dt>
                  <dd>${(jup.priceUsd ?? 0).toFixed(4)}</dd>
                  <dt className="text-muted">Value in dollars</dt>
                  <dd>{formatMoney(jup.usd, "usd")}</dd>
                  <dt className="text-muted">Naira per dollar that day</dt>
                  <dd>{formatMoney(jup.fxRate, "ngn")}</dd>
                  <dt className="font-semibold">Value in naira</dt>
                  <dd className="font-semibold">{formatMoney(jup.local, "ngn")}</dd>
                </dl>
              </div>
              <h3 className="mt-4 text-[18px] font-semibold">Each payment priced at its own hour</h3>
            </li>
            <li data-reveal="2" className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none">
              <div data-ui className="h-[300px] bg-paper p-6 text-ink">
                <p className="text-[16px] font-semibold">Not counted</p>
                <ul className="mt-4 flex flex-col gap-4 text-[16px]">
                  <li className="flex gap-3">
                    <span aria-hidden className="mt-1 size-4 shrink-0 border-2 border-edge" />
                    <span>
                      5 unknown tokens
                      <span className="block text-[14px] text-warn">
                        No reliable price at the time, so left out of totals.
                      </span>
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span aria-hidden className="mt-1 size-4 shrink-0 border-2 border-edge" />
                    <span>
                      0.2 SOL from your own wallet
                      <span className="block text-[14px] text-warn">You signed this yourself, so it may not be income.</span>
                    </span>
                  </li>
                </ul>
              </div>
              <h3 className="mt-4 text-[18px] font-semibold">Spam and self-transfers set aside, with the reason</h3>
            </li>
            <li data-reveal="3" className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none">
              <div data-ui className="h-[300px] bg-paper p-6 text-ink">
                <p className="text-[16px] font-semibold">Then and now</p>
                <div className="mt-6 grid grid-cols-2 gap-4">
                  <div className="bg-surface p-4">
                    <p className="text-[14px] text-muted">When paid</p>
                    <p className="display mt-2 text-[40px] tabular">{formatMoney(sample.total.usd, "usd")}</p>
                  </div>
                  <div className="bg-surface p-4">
                    <p className="text-[14px] text-muted">Today</p>
                    <p className="display mt-2 text-[40px] tabular">{formatMoney(sample.total.usdNow, "usd")}</p>
                  </div>
                </div>
                <p className="mt-4 text-[14px] text-muted">
                  Your income is what it was worth when it arrived. Today&apos;s value is shown beside it.
                </p>
              </div>
              <h3 className="mt-4 text-[18px] font-semibold">What it was worth, and what it&apos;s worth now</h3>
            </li>
          </ul>
          <p className="mt-6 px-[var(--margin)] text-[14px] text-white/70">
            Example figures: real CoinGecko prices for these tokens at these hours.
          </p>
        </section>

        {/* How it works: a till receipt. */}
        <section id="how" aria-labelledby="how-h" className="bg-surface py-28 lg:py-40">
          <div className="grid gap-12 px-[var(--margin)] lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 id="how-h" data-reveal="0" className="display text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]">
                Two minutes, start to stamp
              </h2>
              <p data-reveal="1" className="mt-6 max-w-[40ch] text-[18px]">
                It reads your wallet straight from Solana in your browser, prices every payment with CoinGecko, and
                hands you a payslip you can print or send.
              </p>
              <p data-reveal="2" className="mt-4 max-w-[40ch] text-[18px]">
                Shown in naira by default, or in {Object.keys(CURRENCIES).length - 1} other currencies.
              </p>
            </div>
            <div className="lg:col-span-6 lg:col-start-7">
              <div
                data-ui
                data-reveal="1"
                className="mx-auto max-w-[520px] bg-paper px-6 pb-10 pt-8 sm:px-10"
                style={{ clipPath: zigzag(40) }}
              >
                <p className="display text-center text-[40px]">Earned</p>
                <p className="mt-1 text-center text-[14px] text-muted">One payslip, itemised</p>
                <ol className="mt-8 flex flex-col gap-4 text-[16px]">
                  {steps.map(([what, time]) => (
                    <li key={what} className="flex items-baseline gap-2">
                      <span>{what}</span>
                      <span aria-hidden className="min-w-6 flex-1 translate-y-[-4px] border-b-2 border-dotted border-edge" />
                      <span className="shrink-0 tabular text-muted">{time}</span>
                    </li>
                  ))}
                </ol>
                <p className="mt-8 flex items-baseline justify-between gap-3 bg-ink px-4 py-3 text-[16px] font-semibold text-white">
                  <span>You hold: a stamped payslip</span>
                  <span className="shrink-0 tabular">about 2 min</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* What it prices: names drift off both edges. */}
        <section aria-labelledby="prices-h" className="overflow-hidden bg-paper py-28 lg:py-40">
          <div className="px-[var(--margin)]">
            <h2 id="prices-h" data-reveal="0" className="display max-w-[18ch] text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]">
              Paid in anything, counted in naira
            </h2>
            <p data-reveal="1" className="mt-6 max-w-[52ch] text-[18px]">
              If a token trades in a Solana pool that CoinGecko tracks, it gets a price at the hour you received it.
              If it doesn&apos;t, the payslip says &ldquo;No price&rdquo; instead of guessing.
            </p>
          </div>
          <div aria-hidden className="mt-16 flex w-max drift">
            {[0, 1].map((k) => (
              <p key={k} className="display flex shrink-0 gap-12 pr-12 text-[clamp(4rem,9vw,9rem)] whitespace-nowrap">
                {band.map((b, i) => (
                  <span key={b} className={i % 2 ? "text-blue" : "text-ink"}>
                    {b}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </section>

        {/* Questions: index cards. */}
        <section id="faq" aria-labelledby="faq-h" className="bg-paper pb-28 lg:pb-40">
          <div className="px-[var(--margin)]">
            <h2 id="faq-h" data-reveal="0" className="display text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]">
              Fair questions
            </h2>
            <div data-reveal="1" className="mt-10">
              <FaqCards items={faqs} />
            </div>
          </div>
        </section>

        {/* The close. */}
        <section aria-labelledby="cta-h" className="bg-paper pb-28 lg:pb-40">
          <div className="grid items-end gap-10 px-[var(--margin)] lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2 id="cta-h" data-reveal="0" className="display text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]">
                Your pay, on paper
              </h2>
              <p data-reveal="1" className="mt-6 max-w-[38ch] text-[18px]">
                Your last six months, priced and stamped, in about two minutes. Free, and nothing to install.
              </p>
            </div>
            <a
              href="#start"
              data-reveal="2"
              className="display group block bg-blue px-6 pb-6 pt-10 text-[clamp(5rem,16vw,15rem)] uppercase text-white transition-colors hover:bg-navy lg:col-span-7"
            >
              <span className="inline-block transition-transform duration-300 ease-[var(--ease-out)] group-hover:translate-x-3">
                Prove
              </span>
              <span className="mt-2 block font-sans text-[18px] normal-case tracking-normal">Make my payslip</span>
            </a>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
