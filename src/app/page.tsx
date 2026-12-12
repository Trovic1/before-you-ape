export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-2xl items-center justify-between px-4 py-4">
        <span className="text-sm font-semibold tracking-tight">Before You Ape</span>
        {/* Placeholder: real wallet connect arrives with the wallet report card. */}
        <button
          type="button"
          disabled
          title="Coming soon"
          className="rounded-full border border-border px-4 py-2 text-sm text-muted disabled:cursor-not-allowed"
        >
          Connect wallet
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 pb-24">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Before You Ape</h1>
        <p className="mt-3 text-lg text-muted">Check any Solana token before you buy it.</p>

        <form action="/t" method="get" className="mt-8 flex flex-col gap-3 sm:flex-row">
          <label htmlFor="address" className="sr-only">
            Solana token address
          </label>
          <input
            id="address"
            name="address"
            type="text"
            required
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Paste a token address"
            className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-4 py-3 font-mono text-sm placeholder:font-sans placeholder:text-muted focus:border-foreground focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-foreground px-6 py-3 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          >
            Check token
          </button>
        </form>

        <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted" aria-label="Possible verdicts">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full bg-ok" /> Looks OK
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full bg-careful" /> Be careful
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 rounded-full bg-avoid" /> Avoid
          </li>
        </ul>
      </main>

      <footer className="mx-auto w-full max-w-2xl px-4 py-6 text-xs text-muted">Not financial advice.</footer>
    </div>
  );
}
