"use client";

import { Connection } from "@solana/web3.js";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { scanPayments, type ScanProgress, type ScanResult } from "@/lib/chain";
import { buildStatement, includedLines, lineKey } from "@/lib/statement";
import { CURRENCIES, isCurrency, type Currency, type ValuedPayment } from "@/lib/valuation";
import {
  formatAmount,
  formatDate,
  formatMoney,
  formatMonth,
  formatTime,
  shortAddress,
  solscanAccount,
  solscanTx,
} from "@/lib/format";
import { CoinGeckoAttribution } from "./chrome";

const CURRENCY_KEY = "earned:currency";

type Phase =
  | { kind: "scanning"; progress: ScanProgress | null }
  | { kind: "pricing" }
  | { kind: "ready" }
  | { kind: "error"; message: string };

/** The currency picked last time, kept in localStorage. */
function subscribeCurrency(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(CURRENCY_KEY, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CURRENCY_KEY, cb);
  };
}

function useCurrency(): [Currency, (c: string) => void] {
  const stored = useSyncExternalStore(
    subscribeCurrency,
    () => localStorage.getItem(CURRENCY_KEY),
    () => null,
  );
  const currency: Currency = stored && isCurrency(stored) ? stored : "ngn";
  const set = (c: string) => {
    if (!isCurrency(c)) return;
    localStorage.setItem(CURRENCY_KEY, c);
    window.dispatchEvent(new Event(CURRENCY_KEY));
  };
  return [currency, set];
}

async function fetchValues(scan: ScanResult, currency: Currency): Promise<ValuedPayment[]> {
  const res = await fetch("/api/value", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ currency, payments: scan.payments }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Could not price your payments. Try again in a minute.");
  return body.lines as ValuedPayment[];
}

export function StatementView({ address }: { address: string }) {
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [valued, setValued] = useState<{ currency: Currency; lines: ValuedPayment[] } | null>(null);
  const [valueError, setValueError] = useState<{ currency: Currency; message: string } | null>(null);
  const [currency, pickCurrency] = useCurrency();
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  // Read the wallet's history in the browser.
  useEffect(() => {
    let cancelled = false;
    const conn = new Connection(`${location.origin}/api/rpc`, { commitment: "confirmed", disableRetryOnRateLimit: true });
    scanPayments(conn, address, { onProgress: (p) => !cancelled && setProgress(p) })
      .then((r) => !cancelled && setScan(r))
      .catch(
        (e) =>
          !cancelled &&
          setScanError(
            /429|too many/i.test(e instanceof Error ? e.message : "")
              ? "Solana is busy right now. Wait a minute and try again."
              : "Couldn't read this wallet's history from Solana. Try again in a minute.",
          ),
      );
    return () => {
      cancelled = true;
    };
  }, [address]);

  // Price the payments on the server whenever the scan or currency changes.
  useEffect(() => {
    if (!scan) return;
    let cancelled = false;
    fetchValues(scan, currency)
      .then((lines) => !cancelled && setValued({ currency, lines }))
      .catch(
        (e) => !cancelled && setValueError({ currency, message: e instanceof Error ? e.message : String(e) }),
      );
    return () => {
      cancelled = true;
    };
  }, [scan, currency]);

  const phase: Phase = scanError
    ? { kind: "error", message: scanError }
    : !scan
      ? { kind: "scanning", progress }
      : valueError?.currency === currency
        ? { kind: "error", message: valueError.message }
        : valued?.currency !== currency
          ? { kind: "pricing" }
          : { kind: "ready" };
  const lines = useMemo(() => valued?.lines ?? [], [valued]);

  const statement = useMemo(() => buildStatement(includedLines(lines, toggled)), [lines, toggled]);
  const counted = useMemo(() => new Set(statement.lines.map(lineKey)), [statement]);
  const notCounted = lines.filter((l) => !counted.has(lineKey(l)));

  function toggle(l: ValuedPayment) {
    if (l.usd === null) return;
    setToggled((prev) => {
      const next = new Set(prev);
      const k = lineKey(l);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }

  const maxMonth = Math.max(1, ...statement.byMonth.map((m) => m.usd));

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted">Payslip for</p>
          <h1 className="mt-1 font-mono text-lg">
            <a href={solscanAccount(address)} target="_blank" rel="noopener" className="hover:underline" title={address}>
              {shortAddress(address)}
            </a>
          </h1>
          {scan && (
            <p className="mt-1 text-sm text-muted">
              {formatDate(scan.since)} to today · {scan.scannedTransactions} transactions read
            </p>
          )}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted print:hidden">
          Show in
          <select
            value={currency}
            onChange={(e) => pickCurrency(e.target.value)}
            className="rounded-lg border border-border bg-surface px-3 py-2 text-foreground focus:border-foreground focus:outline-none"
          >
            {Object.entries(CURRENCIES).map(([code, name]) => (
              <option key={code} value={code}>
                {code.toUpperCase()} · {name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {phase.kind === "scanning" && <ScanningCard progress={phase.progress} />}
      {phase.kind === "pricing" && <Card>Valuing each payment at the hour it arrived…</Card>}
      {phase.kind === "error" && (
        <Card>
          <p role="alert" className="text-avoid">
            {phase.message}
          </p>
          <button onClick={() => location.reload()} className="mt-3 text-sm underline">
            Try again
          </button>
        </Card>
      )}

      {phase.kind === "ready" && lines.length === 0 && (
        <Card>
          <p className="font-medium">No incoming payments in the last 6 months.</p>
          <p className="mt-1 text-sm text-muted">
            We looked for tokens or SOL that someone else sent to this wallet. Swaps don&apos;t count as income.
          </p>
        </Card>
      )}

      {phase.kind === "ready" && lines.length > 0 && (
        <>
          <section aria-labelledby="total" className="rounded-2xl border border-border bg-surface p-5">
            <h2 id="total" className="text-sm text-muted">
              Received in the last 6 months
            </h2>
            <p className="mt-2 text-4xl font-bold tracking-tight tabular-nums">{formatMoney(statement.total.local, currency)}</p>
            <p className="mt-1 text-muted tabular-nums">
              {currency !== "usd" && <>{formatMoney(statement.total.usd, "usd")} · </>}
              {statement.total.count} {statement.total.count === 1 ? "payment" : "payments"}
            </p>
            {statement.total.usdNow !== null && (
              <p className="mt-3 text-sm text-muted">
                Worth <span className="text-foreground tabular-nums">{formatMoney(statement.total.usdNow, "usd")}</span> at
                today&apos;s prices.
              </p>
            )}
            {scan?.truncated && (
              <p className="mt-3 text-sm text-careful">
                This wallet is very busy, so we read only its most recent transactions. Older payments may be missing.
              </p>
            )}
            <CoinGeckoAttribution className="mt-4" />
          </section>

          <section aria-labelledby="months">
            <h2 id="months" className="text-lg font-semibold">
              By month
            </h2>
            <ul className="mt-3 flex flex-col gap-3">
              {statement.byMonth.map((m) => (
                <li key={m.key}>
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span>{formatMonth(m.key)}</span>
                    <span className="tabular-nums">
                      {formatMoney(m.local, currency)}
                      {currency !== "usd" && <span className="ml-2 text-muted">{formatMoney(m.usd, "usd")}</span>}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-border" aria-hidden>
                    <div className="h-1.5 rounded-full bg-accent" style={{ width: `${(m.usd / maxMonth) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="payments">
            <h2 id="payments" className="text-lg font-semibold">
              Payments
            </h2>
            <p className="mt-1 text-sm text-muted">Untick anything that wasn&apos;t income, like money from yourself.</p>
            <PaymentList lines={statement.lines} currency={currency} counted={counted} onToggle={toggle} />
          </section>

          {notCounted.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer text-lg font-semibold">
                Not counted <span className="text-sm font-normal text-muted">({notCounted.length})</span>
              </summary>
              <p className="mt-1 text-sm text-muted">Left out by default. Tick any that were income.</p>
              <PaymentList lines={notCounted} currency={currency} counted={counted} onToggle={toggle} />
            </details>
          )}

          <div className="grid gap-8 sm:grid-cols-2">
            <GroupTable title="By token" rows={statement.byToken} currency={currency} />
            <GroupTable title="By sender" rows={statement.bySender} currency={currency} addresses />
          </div>
        </>
      )}
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-border bg-surface p-5 text-sm">{children}</div>;
}

function ScanningCard({ progress }: { progress: ScanProgress | null }) {
  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;
  const label =
    !progress || progress.stage === "signatures"
      ? `Finding this wallet's transactions${progress ? ` (${progress.done} of ${progress.total} accounts)` : ""}…`
      : `Reading transactions: ${progress.done} of ${progress.total}`;
  return (
    <Card>
      <p aria-live="polite">{label}</p>
      <div className="mt-3 h-1.5 rounded-full bg-border" aria-hidden>
        <div className="h-1.5 rounded-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">This runs in your browser, straight from Solana. Busy wallets take a minute.</p>
    </Card>
  );
}

const PAGE = 20;

function PaymentList({
  lines: all,
  currency,
  counted,
  onToggle,
}: {
  lines: ValuedPayment[];
  currency: Currency;
  counted: Set<string>;
  onToggle: (l: ValuedPayment) => void;
}) {
  const [shown, setShown] = useState(PAGE);
  const lines = all.slice(0, shown);
  return (
    <>
    <ul className="mt-3 divide-y divide-border rounded-2xl border border-border">
      {lines.map((l) => {
        const k = lineKey(l);
        const isCounted = counted.has(k);
        return (
          <li key={l.id} className="flex gap-3 p-4">
            <input
              type="checkbox"
              checked={isCounted}
              disabled={l.usd === null}
              onChange={() => onToggle(l)}
              aria-label={`Count ${formatAmount(l.amount)} ${l.symbol ?? "tokens"} from ${formatDate(l.blockTime)}`}
              className="mt-1 size-4 shrink-0 accent-[var(--accent)] print:hidden"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  {l.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.imageUrl} alt="" width={20} height={20} className="size-5 shrink-0 rounded-full" />
                  ) : (
                    <span aria-hidden className="size-5 shrink-0 rounded-full bg-border" />
                  )}
                  <span className="truncate font-medium tabular-nums">
                    {formatAmount(l.amount)} {l.symbol ?? shortAddress(l.mint)}
                  </span>
                </div>
                <div className="text-right tabular-nums">
                  <div className={isCounted ? "" : "text-muted"}>{formatMoney(l.local, currency)}</div>
                  {currency !== "usd" && l.usd !== null && <div className="text-xs text-muted">{formatMoney(l.usd, "usd")}</div>}
                </div>
              </div>
              <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted">
                <a href={solscanTx(l.signature)} target="_blank" rel="noopener" className="hover:underline">
                  {formatTime(l.blockTime)}
                </a>
                <span>
                  from{" "}
                  {l.from ? (
                    <a href={solscanAccount(l.from)} target="_blank" rel="noopener" className="font-mono hover:underline">
                      {shortAddress(l.from)}
                    </a>
                  ) : (
                    "unknown"
                  )}
                </span>
                {l.usdNow !== null && l.usd !== null && <span>now {formatMoney(l.usdNow, "usd")}</span>}
              </div>
              {l.note && <p className="mt-1 text-xs text-careful">{l.note}</p>}
            </div>
          </li>
        );
      })}
    </ul>
    {all.length > shown && (
      <button
        onClick={() => setShown(all.length)}
        className="mt-3 w-full rounded-xl border border-border py-2 text-sm text-muted hover:text-foreground print:hidden"
      >
        Show all {all.length}
      </button>
    )}
    </>
  );
}

function GroupTable({
  title,
  rows,
  currency,
  addresses = false,
}: {
  title: string;
  rows: { key: string; label: string; usd: number; local: number | null; count: number }[];
  currency: Currency;
  addresses?: boolean;
}) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{title}</h2>
      <table className="mt-3 w-full text-sm">
        <tbody>
          {rows.slice(0, 8).map((r) => (
            <tr key={r.key} className="border-b border-border last:border-0">
              <td className="py-2">
                {addresses && r.key !== "unknown" ? (
                  <a href={solscanAccount(r.key)} target="_blank" rel="noopener" className="font-mono hover:underline">
                    {shortAddress(r.key)}
                  </a>
                ) : (
                  r.label
                )}
                <span className="ml-2 text-xs text-muted">×{r.count}</span>
              </td>
              <td className="py-2 text-right tabular-nums">{formatMoney(r.local, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
