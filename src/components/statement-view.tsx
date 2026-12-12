"use client";

import { Connection } from "@solana/web3.js";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { scanPayments, type ScanProgress, type ScanResult } from "@/lib/chain";
import { buildStatement, includedLines, lineKey } from "@/lib/statement";
import {
  CURRENCIES,
  isCurrency,
  type Currency,
  type ValuedPayment,
} from "@/lib/valuation";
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

async function fetchValues(
  scan: ScanResult,
  currency: Currency,
): Promise<ValuedPayment[]> {
  const res = await fetch("/api/value", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ currency, payments: scan.payments }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok)
    throw new Error(
      body?.error ?? "Could not price your payments. Try again in a minute.",
    );
  return body.lines as ValuedPayment[];
}

export function StatementView({ address }: { address: string }) {
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [valued, setValued] = useState<{
    currency: Currency;
    lines: ValuedPayment[];
  } | null>(null);
  const [valueError, setValueError] = useState<{
    currency: Currency;
    message: string;
  } | null>(null);
  const [currency, pickCurrency] = useCurrency();
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  // Read the wallet's history in the browser.
  useEffect(() => {
    let cancelled = false;
    const conn = new Connection(`${location.origin}/api/rpc`, {
      commitment: "confirmed",
      disableRetryOnRateLimit: true,
    });
    scanPayments(conn, address, {
      onProgress: (p) => !cancelled && setProgress(p),
    })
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
        (e) =>
          !cancelled &&
          setValueError({
            currency,
            message: e instanceof Error ? e.message : String(e),
          }),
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

  const statement = useMemo(
    () => buildStatement(includedLines(lines, toggled)),
    [lines, toggled],
  );
  const counted = useMemo(
    () => new Set(statement.lines.map(lineKey)),
    [statement],
  );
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

  const ready = phase.kind === "ready";
  const months = [...statement.byMonth].reverse();

  return (
    <div className="flex flex-col">
      {/* Title row */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="display text-[30px] leading-none sm:text-[32px]">
            Payslip for{" "}
            <a
              href={solscanAccount(address)}
              target="_blank"
              rel="noopener"
              title={address}
              className="hover:text-blue"
            >
              {shortAddress(address)}
            </a>
          </h1>
          <p className="mt-3 text-[14px] text-muted">
            {scan ? (
              <>
                {formatDate(scan.since)} to today · {scan.scannedTransactions}{" "}
                transactions read from Solana · priced by CoinGecko
              </>
            ) : (
              "Last 180 days · read from Solana · priced by CoinGecko"
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <label className="flex items-center gap-2 text-[14px] text-muted">
            Show in
            <select
              value={currency}
              onChange={(e) => pickCurrency(e.target.value)}
              className="h-10 rounded-md border border-edge bg-paper px-2 text-[15px] text-ink focus-visible:outline-blue"
            >
              {Object.entries(CURRENCIES).map(([code, name]) => (
                <option key={code} value={code}>
                  {code.toUpperCase()} · {name}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => window.print()}
            disabled={!ready || lines.length === 0}
            className="h-10 rounded-md bg-blue px-4 text-[15px] font-semibold text-white transition-[transform,background-color] hover:bg-navy active:scale-[0.97] disabled:bg-edge disabled:text-muted"
          >
            Download PDF
          </button>
        </div>
      </div>

      {scan?.truncated && ready && (
        <p className="mt-6 rounded-md bg-[#fffbeb] px-3 py-2 text-[14px] text-warn">
          This wallet is very busy, so we read only its most recent{" "}
          {scan.scannedTransactions} transactions. Older payments may be
          missing.
        </p>
      )}

      {phase.kind === "scanning" && <Progress progress={phase.progress} />}
      {phase.kind === "pricing" && (
        <Panel className="mt-8">
          <p aria-live="polite" className="text-[16px]">
            Found {scan?.payments.length ?? 0} incoming payments. Pricing each
            one at the hour it arrived…
          </p>
          <Bar pct={100} />
        </Panel>
      )}
      {phase.kind === "error" && (
        <Panel className="mt-8">
          <p role="alert" className="text-[16px] font-medium text-red">
            {phase.message}
          </p>
          <button
            onClick={() => location.reload()}
            className="mt-4 h-10 rounded-md bg-ink px-4 text-[15px] font-semibold text-white hover:bg-navy"
          >
            Try again
          </button>
        </Panel>
      )}

      {ready && lines.length === 0 && (
        <Panel className="mt-8">
          <p className="text-[18px] font-semibold">
            No incoming payments in the last 6 months.
          </p>
          <p className="mt-2 max-w-[60ch] text-[15px] text-muted">
            We looked for tokens or SOL that someone else sent to this wallet.
            Swaps and transfers you made yourself don&apos;t count as income.
            Check the address is the one you get paid to.
          </p>
        </Panel>
      )}

      {ready && lines.length > 0 && (
        <>
          {/* Stats */}
          <dl className="rise mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Received, valued on the day"
              value={formatMoney(statement.total.local, currency)}
              strong
            />
            <Stat
              label="In US dollars"
              value={formatMoney(statement.total.usd, "usd")}
            />
            <Stat
              label="Payments counted"
              value={`${statement.total.count} of ${lines.length}`}
            />
            <Stat
              label="Worth at today's prices"
              value={formatMoney(statement.total.usdNow, "usd")}
            />
          </dl>

          {statement.total.count === 0 ? (
            <Panel className="mt-3">
              <p className="text-[17px] font-semibold">
                None of the {lines.length} payments counted by default.
              </p>
              <p className="mt-2 max-w-[62ch] text-[15px] text-muted">
                Each was under $1, had no reliable price, or came from you. Open{" "}
                <strong>Not counted</strong> below to see why, and tick any that
                were income.
              </p>
              <CoinGeckoAttribution className="mt-4" />
            </Panel>
          ) : (
            <>
              {/* Charts */}
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                <Panel>
                  <h2 className="text-[15px] font-semibold">
                    By month, in {currency.toUpperCase()}
                  </h2>
                  <div
                    className="mt-6 flex h-[180px] items-end gap-2"
                    role="img"
                    aria-label="Income by month"
                  >
                    {months.map((m, i) => {
                      const max = Math.max(
                        ...months.map((x) => x.local ?? x.usd),
                      );
                      const v = m.local ?? m.usd;
                      return (
                        <div
                          key={m.key}
                          className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
                        >
                          <span className="text-[12px] tabular text-muted">
                            {formatMoney(m.local, currency)}
                          </span>
                          <div
                            className="grow-bar w-full max-w-16 bg-blue"
                            style={{
                              height: `${Math.max(2, (v / max) * 120)}px`,
                              animationDelay: `${i * 60}ms`,
                            }}
                          />
                          <span className="text-[12px] text-muted">
                            {formatMonth(m.key).split(" ")[0].slice(0, 3)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </Panel>
                <Panel>
                  <h2 className="text-[15px] font-semibold">By token</h2>
                  <ul className="mt-5 flex flex-col gap-3">
                    {statement.byToken.slice(0, 5).map((t) => (
                      <li
                        key={t.key}
                        className="grid grid-cols-[5rem_1fr_auto] items-center gap-3 text-[14px]"
                      >
                        <span className="truncate font-medium">{t.label}</span>
                        <span className="h-3 bg-surface">
                          <span
                            className="grow-x block h-3 bg-blue"
                            style={{
                              width: `${(t.usd / Math.max(1, statement.byToken[0].usd)) * 100}%`,
                            }}
                          />
                        </span>
                        <span className="tabular">
                          {formatMoney(t.local, currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {statement.byToken.length > 5 && (
                    <p className="mt-3 text-[13px] text-muted">
                      and {statement.byToken.length - 5} more tokens
                    </p>
                  )}
                </Panel>
              </div>
              <CoinGeckoAttribution className="mt-3" />
            </>
          )}

          {/* Payments */}
          <PaymentsTable
            counted={statement.lines}
            notCounted={notCounted}
            currency={currency}
            countedKeys={counted}
            onToggle={toggle}
          />

          {statement.bySender.length > 0 && (
            <section aria-labelledby="senders" className="mt-10">
              <h2 id="senders" className="text-[20px] font-semibold">
                Who paid you
              </h2>
              <div className="mt-4 overflow-hidden rounded-xl border border-edge bg-paper">
                <table className="w-full text-[15px]">
                  <thead className="bg-frame">
                    <tr className="text-left text-[13px] text-muted">
                      <th className="py-2.5 pl-4 font-semibold">Sender</th>
                      <th className="py-2.5 text-right font-semibold">
                        Payments
                      </th>
                      <th className="py-2.5 pr-4 text-right font-semibold">
                        Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.bySender.slice(0, 10).map((r) => (
                      <tr key={r.key} className={"border-t border-rule" /* taste-skill-ignore: rows of a real table */}>
                        <td className="py-3 pl-4">
                          {r.key !== "unknown" ? (
                            <a
                              href={solscanAccount(r.key)}
                              target="_blank"
                              rel="noopener"
                              className="hover:text-blue"
                            >
                              {shortAddress(r.key)}
                            </a>
                          ) : (
                            "Unknown"
                          )}
                        </td>
                        <td className="py-3 text-right tabular">{r.count}</td>
                        <td className="py-3 pr-4 text-right tabular">
                          {formatMoney(r.local, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-xl border border-edge bg-paper p-5 ${className}`}>
      {children}
    </div>
  );
}

function Stat({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`rounded-xl p-4 sm:p-5 ${strong ? "border-2 border-blue bg-paper text-blue" : "border border-edge bg-paper"}`}
    >
      <dt className="text-[13px] text-muted">
        {label}
      </dt>
      <dd className="display mt-2 text-[30px] leading-none tabular sm:text-[38px]">
        {value}
      </dd>
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="mt-4 h-2 bg-surface" aria-hidden>
      <div
        className={`h-2 bg-blue transition-[width] duration-500`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function Progress({ progress }: { progress: ScanProgress | null }) {
  const pct =
    progress && progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 4;
  const label =
    !progress || progress.stage === "signatures"
      ? `Finding this wallet's transactions${progress ? `: ${progress.done} of ${progress.total} accounts` : ""}`
      : `Reading transactions: ${progress.done} of ${progress.total}`;
  return (
    <Panel className="mt-8">
      <p aria-live="polite" className="text-[16px]">
        {label}
      </p>
      <Bar pct={pct} />
      <p className="mt-3 text-[14px] text-muted">
        This runs in your browser, straight from Solana. A busy wallet takes
        about a minute.
      </p>
    </Panel>
  );
}

const PAGE = 25;

function PaymentsTable({
  counted,
  notCounted,
  currency,
  countedKeys,
  onToggle,
}: {
  counted: ValuedPayment[];
  notCounted: ValuedPayment[];
  currency: Currency;
  countedKeys: Set<string>;
  onToggle: (l: ValuedPayment) => void;
}) {
  const [tab, setTab] = useState<"counted" | "not">(
    counted.length === 0 && notCounted.length > 0 ? "not" : "counted",
  );
  const [shown, setShown] = useState(PAGE);
  const all = tab === "counted" ? counted : notCounted;
  const rows = all.slice(0, shown);
  const tabs = [
    ["counted", `Counted (${counted.length})`],
    ["not", `Not counted (${notCounted.length})`],
  ] as const;
  return (
    <section aria-labelledby="payments" className="mt-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="payments" className="text-[20px] font-semibold">
            Payments
          </h2>
          <p className="mt-1 text-[14px] text-muted">
            {tab === "counted"
              ? "Untick anything that wasn't income, like money from yourself."
              : "Left out by default, with the reason. Tick any that were income."}
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Payments"
          className="flex gap-5 text-[15px] print:hidden"
        >
          {tabs.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id);
                setShown(PAGE);
              }}
              className={`border-b-2 pb-1 ${tab === id ? "border-blue font-semibold text-ink" : "border-transparent text-muted hover:text-ink"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-xl border border-edge bg-paper">
        <table className="w-full text-[15px]">
          <thead className="bg-frame text-left text-[13px] text-muted">
            <tr>
              <th className="w-10 py-2.5 pl-4 print:hidden">
                <span className="sr-only">Counted</span>
              </th>
              <th className="py-2.5 pl-2 font-semibold">Received</th>
              <th className="hidden py-2.5 font-semibold md:table-cell">
                From
              </th>
              <th className="py-2.5 pr-4 text-right font-semibold">Value</th>
              <th className="hidden py-2.5 pr-4 text-right font-semibold lg:table-cell">
                Worth now
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-muted">
                  Nothing here.
                </td>
              </tr>
            )}
            {rows.map((l) => {
              const isCounted = countedKeys.has(lineKey(l));
              return (
                <tr key={l.id} className={"border-t border-rule align-top" /* taste-skill-ignore: rows of a real table */}>
                  <td className="py-3 pl-4 print:hidden">
                    <input
                      type="checkbox"
                      checked={isCounted}
                      disabled={l.usd === null}
                      onChange={() => onToggle(l)}
                      aria-label={`Count ${formatAmount(l.amount)} ${l.symbol ?? "tokens"} from ${formatDate(l.blockTime)}`}
                      className="mt-1 size-4 accent-[var(--blue)]"
                    />
                  </td>
                  <td className="py-3 pl-2 pr-3">
                    <span className="font-medium tabular">
                      {formatAmount(l.amount)}{" "}
                      {l.symbol ?? shortAddress(l.mint)}
                    </span>
                    <a
                      href={solscanTx(l.signature)}
                      target="_blank"
                      rel="noopener"
                      className="block text-[13px] text-muted hover:text-blue"
                    >
                      {formatTime(l.blockTime)}
                    </a>
                    <span className="block text-[13px] text-muted md:hidden">
                      from {l.from ? shortAddress(l.from) : "unknown"}
                    </span>
                    {l.note && !isCounted && (
                      <span className="mt-1 block text-[13px] text-warn">
                        {l.note}
                      </span>
                    )}
                  </td>
                  <td className="hidden py-3 pr-3 md:table-cell">
                    {l.from ? (
                      <a
                        href={solscanAccount(l.from)}
                        target="_blank"
                        rel="noopener"
                        className="hover:text-blue"
                      >
                        {shortAddress(l.from)}
                      </a>
                    ) : (
                      <span className="text-muted">Unknown</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-right tabular">
                    <span className={isCounted ? "" : "text-muted"}>
                      {formatMoney(l.local, currency)}
                    </span>
                    {currency !== "usd" && l.usd !== null && (
                      <span className="block text-[13px] text-muted">
                        {formatMoney(l.usd, "usd")}
                      </span>
                    )}
                  </td>
                  <td className="hidden py-3 pr-4 text-right tabular text-muted lg:table-cell">
                    {l.usd !== null ? formatMoney(l.usdNow, "usd") : "–"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {all.length > shown && (
        <button
          onClick={() => setShown(all.length)}
          className="mt-3 h-10 w-full rounded-md bg-surface text-[15px] font-medium hover:bg-edge print:hidden"
        >
          Show all {all.length}
        </button>
      )}
    </section>
  );
}
