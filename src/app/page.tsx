import { AddressForm } from "@/components/address-form";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { FaqCards, type Faq } from "@/components/faq-cards";
import {
  HeroCurrency,
  HeroSample,
  SampleShowcase,
} from "@/components/home-sample";
import { Interactions, Letters } from "@/components/interactions";
import { Reveal } from "@/components/reveal";
import { SampleProvider } from "@/components/sample-context";
import { CURRENCIES } from "@/lib/currencies";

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
  ["Convert to your currency at that day's rate", "instant"],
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
  "€ Euro",
  "JUP",
  "¥ Yen",
  "BONK",
  "£ Pound",
  "PYTH",
  "₹ Rupee",
  "JTO",
  "₱ Peso",
  "WIF",
  "CHF Franc",
  "RAY",
  "R$ Real",
];

export default function Home() {
  return (
    <SampleProvider>
      <div className="flex flex-1 flex-col">
        <Reveal />
        <Interactions />

        {/* Hero: one blue field; a light follows the cursor, the payslip tilts toward it. */}
        <section
          data-spotlight
          className="relative overflow-hidden bg-blue text-white"
        >
          <SiteHeader tone="blue" />
          <div className="px-[var(--margin)] pb-16 pt-8 lg:pb-24 lg:pt-10">
            <h1 className="display text-[clamp(4.5rem,15.5vw,15rem)] uppercase">
              <Letters text="Proof" />{" "}
              <Letters text="of" className="normal-case italic" />{" "}
              <Letters text="pay" />
            </h1>
            <div className="mt-10 grid items-start gap-12 lg:mt-6 lg:grid-cols-12">
              <div className="lg:col-span-6 lg:pt-10" id="start">
                <p className="max-w-[30ch] text-[clamp(1.375rem,1.1rem+0.9vw,1.875rem)] leading-snug">
                  Six months of Solana payments, valued in your own currency on
                  the day you were paid.
                </p>
                <div className="mt-8 max-w-xl">
                  <AddressForm tone="blue" />
                  <HeroCurrency />
                </div>
                <a
                  href="https://www.coingecko.com/en/api"
                  target="_blank"
                  rel="noopener"
                  data-magnetic="0.25"
                  className="glass glass-sheen mt-12 inline-flex items-center gap-3 rounded-full px-7 py-4"
                >
                  <span className="gradient-text display text-[30px] leading-none sm:text-[34px]">
                    Built with CoinGecko API
                  </span>
                </a>
              </div>
              <div className="lg:col-span-5 lg:col-start-8">
                <HeroSample />
              </div>
            </div>
          </div>
        </section>

        <main className="flex flex-col">
          {/* Showcase: real pieces of the product, swipeable. */}
          <section
            aria-labelledby="shows"
            className="bg-navy py-28 text-white lg:py-40"
          >
            <div className="px-[var(--margin)]">
              <h2
                id="shows"
                data-reveal="0"
                className="display max-w-[16ch] text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]"
              >
                Every line has a receipt
              </h2>
              <p
                data-reveal="1"
                className="mt-6 max-w-[46ch] text-[18px] text-white/90"
              >
                Each payment links to its Solana transaction and to the price
                CoinGecko had for that token, at that hour. Nothing is rounded
                into a guess.
              </p>
            </div>
            <SampleShowcase />
            <p className="mt-6 px-[var(--margin)] text-[14px] text-white/70">
              Example figures: real CoinGecko prices and exchange rates for
              these tokens at these hours.
            </p>
          </section>

          {/* How it works: a till receipt. */}
          <section
            id="how"
            aria-labelledby="how-h"
            className="bg-surface py-28 lg:py-40"
          >
            <div className="grid gap-12 px-[var(--margin)] lg:grid-cols-12">
              <div className="lg:col-span-5">
                <h2
                  id="how-h"
                  data-reveal="0"
                  className="display text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]"
                >
                  Two minutes, start to stamp
                </h2>
                <p data-reveal="1" className="mt-6 max-w-[40ch] text-[18px]">
                  It reads your wallet straight from Solana in your browser,
                  prices every payment with CoinGecko, and hands you a payslip
                  you can print or send.
                </p>
                <p data-reveal="2" className="mt-4 max-w-[40ch] text-[18px]">
                  Naira, pesos, yen, euros, pounds, francs: pick any of{" "}
                  {Object.keys(CURRENCIES).length} currencies and switch
                  whenever you like.
                </p>
              </div>
              <div className="lg:col-span-6 lg:col-start-7">
                <div
                  data-ui
                  data-reveal="1"
                  className="mx-auto max-w-[520px] bg-paper px-6 pb-10 pt-8 sm:px-10"
                  style={{ clipPath: zigzag(40) }}
                >
                  <p className="display text-center text-[40px]">Paystub</p>
                  <p className="mt-1 text-center text-[14px] text-muted">
                    One payslip, itemised
                  </p>
                  <ol className="mt-8 flex flex-col gap-4 text-[16px]">
                    {steps.map(([what, time]) => (
                      <li
                        key={what}
                        className="receipt-row -mx-3 flex items-baseline gap-2 px-3 py-1"
                      >
                        <span>{what}</span>
                        <span
                          aria-hidden
                          className="min-w-6 flex-1 translate-y-[-4px] border-b-2 border-dotted border-edge"
                        />
                        <span className="shrink-0 tabular text-muted">
                          {time}
                        </span>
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
          <section
            aria-labelledby="prices-h"
            className="overflow-hidden bg-paper py-28 lg:py-40"
          >
            <div className="px-[var(--margin)]">
              <h2
                id="prices-h"
                data-reveal="0"
                className="display max-w-[18ch] text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]"
              >
                Paid in any token, counted in your money
              </h2>
              <p data-reveal="1" className="mt-6 max-w-[52ch] text-[18px]">
                If a token trades in a Solana pool that CoinGecko tracks, it
                gets a price at the hour you received it. If it doesn&apos;t,
                the payslip says &ldquo;No price&rdquo; instead of guessing.
              </p>
            </div>
            <div className="drift-wrap mt-16">
              <div aria-hidden className="flex w-max drift">
                {[0, 1].map((k) => (
                  <p
                    key={k}
                    className="display flex shrink-0 gap-12 pr-12 text-[clamp(4rem,9vw,9rem)] whitespace-nowrap"
                  >
                    {band.map((b, i) => (
                      <span
                        key={b}
                        className={i % 2 ? "text-blue" : "text-ink"}
                      >
                        {b}
                      </span>
                    ))}
                  </p>
                ))}
              </div>
            </div>
          </section>

          {/* Questions: index cards. */}
          <section
            id="faq"
            aria-labelledby="faq-h"
            className="bg-paper pb-28 lg:pb-40"
          >
            <div className="px-[var(--margin)]">
              <h2
                id="faq-h"
                data-reveal="0"
                className="display text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]"
              >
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
                <h2
                  id="cta-h"
                  data-reveal="0"
                  className="display text-[clamp(2.75rem,1.4rem+4.4vw,5.5rem)]"
                >
                  Your pay, on paper
                </h2>
                <p data-reveal="1" className="mt-6 max-w-[38ch] text-[18px]">
                  Your last six months, priced and stamped, in about two
                  minutes. Free, and nothing to install.
                </p>
              </div>
              <a
                href="#start"
                data-reveal="2"
                data-tilt="6"
                className="display group relative block bg-blue px-6 pb-6 pt-10 text-[clamp(5rem,16vw,15rem)] uppercase text-white transition-colors hover:bg-navy lg:col-span-7"
              >
                <span className="inline-block transition-transform duration-300 ease-[var(--ease-out)] group-hover:translate-x-3">
                  Prove
                </span>
                <span className="mt-2 block font-sans text-[18px] normal-case tracking-normal">
                  Make my payslip
                </span>
              </a>
            </div>
          </section>
        </main>

        <SiteFooter />
      </div>
    </SampleProvider>
  );
}
