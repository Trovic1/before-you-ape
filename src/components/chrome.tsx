import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-4 print:hidden">
      <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
        <span aria-hidden className="grid size-6 place-items-center rounded-md bg-accent text-xs font-bold text-background">
          E
        </span>
        Earned
      </Link>
    </header>
  );
}

export function CoinGeckoAttribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs text-muted ${className}`}>
      Prices:{" "}
      <a href="https://www.coingecko.com" target="_blank" rel="noopener" className="underline hover:text-foreground">
        Data provided by CoinGecko
      </a>
    </p>
  );
}

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-2xl px-4 py-6 text-xs text-muted print:hidden">
      Proof of income, not tax or financial advice.
    </footer>
  );
}
