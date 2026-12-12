import Link from "next/link";
import { Letters } from "./interactions";

const REPO = "https://github.com/Trovic1/before-you-ape";

/** The site bar. `tone="blue"` sits on the blue hero field; `paper` on white. */
export function SiteHeader({
  tone = "paper",
  action = "Make my payslip",
}: {
  tone?: "blue" | "paper";
  action?: string | null;
}) {
  const onBlue = tone === "blue";
  return (
    <header
      className={`relative z-10 flex items-center justify-between gap-4 px-[var(--margin)] py-4 print:hidden ${onBlue ? "text-white" : "text-ink"}`}
    >
      <Link href="/" className="display text-[32px] leading-none">
        Paystub
      </Link>
      <nav aria-label="Main" className="flex items-center gap-5 text-[15px]">
        <Link href="/#how" className="hidden underline-offset-4 hover:underline sm:inline">
          How it works
        </Link>
        <Link href="/#faq" className="hidden underline-offset-4 hover:underline sm:inline">
          Questions
        </Link>
        {action && (
          <Link
            href="/#start"
            data-magnetic="0.3"
            className={`px-4 py-2 font-semibold transition-transform active:scale-[0.97] ${onBlue ? "bg-ink text-white hover:bg-navy" : "bg-blue text-white hover:bg-navy"}`}
          >
            {action}
          </Link>
        )}
      </nav>
    </header>
  );
}

export function CoinGeckoAttribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[13px] text-muted ${className}`}>
      Prices:{" "}
      <a href="https://www.coingecko.com" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
        Data provided by CoinGecko
      </a>
    </p>
  );
}

/** The red close: the name returns at full width. */
export function SiteFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer className="overflow-hidden bg-red px-[var(--margin)] pb-6 pt-14 text-ink print:hidden">
      <div className="flex flex-col gap-6 text-[15px] sm:flex-row sm:items-end sm:justify-between">
        <p className="max-w-md">
          Proof of income for people paid on Solana. Not tax or financial advice.
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li>
            <a href="https://www.coingecko.com" target="_blank" rel="noopener" className="underline underline-offset-4">
              Data provided by CoinGecko
            </a>
          </li>
          <li>
            <a href={REPO} target="_blank" rel="noopener" className="underline underline-offset-4">
              Source on GitHub
            </a>
          </li>
        </ul>
      </div>
      <p className={`display mt-10 ${compact ? "whitespace-nowrap text-[15vw] sm:text-[12vw]" : "whitespace-nowrap text-[33vw]"} -ml-[0.04em] leading-[0.72]`}>
        <Letters text="Paystub" />
      </p>
    </footer>
  );
}
