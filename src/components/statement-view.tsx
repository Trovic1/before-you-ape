"use client";

import { Connection } from "@solana/web3.js";
import { useEffect, useMemo, useState } from "react";
import { buildMemo, encodeLineKeys, factsHash } from "@/lib/anchor";
import { scanPayments, type ScanProgress, type ScanResult } from "@/lib/chain";
import { currencyName } from "@/lib/currencies";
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
import {
  PERIODS,
  buildStatement,
  includedLines,
  lineKey,
  monthlySummary,
  toCsv,
  withinPeriod,
  type PayerNames,
  type PeriodDays,
} from "@/lib/statement";
import type { Currency, ValuedPayment } from "@/lib/valuation";
import { CoinGeckoAttribution } from "./chrome";
import { CurrencySelect } from "./currency-select";
import { PrintPayslip } from "./print-payslip";
import { ScreenWatermark } from "./watermark";
import { Stamp } from "./stamp";
import { StampButton, StampLink, Wallets } from "./stamp-panel";
import { useCurrency } from "./use-currency";
import { parseRecord, useLocalString } from "./use-local";

type Phase =
  | { kind: "scanning"; progress: ScanProgress | null }
  | { kind: "pricing" }
  | { kind: "ready" }
  | { kind: "error"; message: string };

const DAY = 86_400;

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

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function StatementView({ address }: { address: string }) {
  return (
    <Wallets>
      <Statement address={address} />
    </Wallets>
  );
}

function Statement({ address }: { address: string }) {
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [valued, setValued] = useState<{ currency: Currency; lines: ValuedPayment[] } | null>(null);
  const [valueError, setValueError] = useState<{ currency: Currency; message: string } | null>(null);
  const [currency, pickCurrency] = useCurrency();
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [period, setPeriod] = useState<PeriodDays>(180);
  const [holder, setHolder] = useLocalString(`earned:holder:${address}`);
  const [namesRaw, setNamesRaw] = useLocalString(`earned:names:${address}`);
  const names: PayerNames = parseRecord(namesRaw);
  const [stampsRaw, setStampsRaw] = useLocalString(`earned:stamps:${address}`);
  const stamps = parseRecord(stampsRaw); // facts hash -> stamp signature
  const [facts, setFacts] = useState<{ key: string; hash: string } | null>(null);
  const [justStamped, setJustStamped] = useState(false);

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
      .catch((e) => !cancelled && setValueError({ currency, message: e instanceof Error ? e.message : String(e) }));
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

  // The period ends when the scan did, so a stamp and its check cover the same days.
  const to = scan ? scan.since + 180 * DAY : 0;
  const from = to - period * DAY;
  const lines = useMemo(() => (valued && scan ? withinPeriod(valued.lines, period, to) : []), [valued, scan, period, to]);
  const statement = useMemo(() => buildStatement(includedLines(lines, toggled)), [lines, toggled]);
  const summary = useMemo(() => monthlySummary(statement, period, to), [statement, period, to]);
  const counted = useMemo(() => new Set(statement.lines.map(lineKey)), [statement]);
  const notCounted = lines.filter((l) => !counted.has(lineKey(l)));

  // Fingerprint of what's counted, recomputed whenever the ticks or period change.
  const factsKey = `${period}|${to}|${[...counted].sort().join()}`;
  useEffect(() => {
    if (!scan || statement.lines.length === 0) return;
    let cancelled = false;
    factsHash(address, period, to, statement.lines).then((hash) => !cancelled && setFacts({ key: factsKey, hash }));
    return () => {
      cancelled = true;
    };
  }, [address, period, to, statement, scan, factsKey]);
  const hash = facts?.key === factsKey ? facts.hash : null;
  const stampSignature = hash ? (stamps[hash] ?? null) : null;
  // The check link lists the counted payments, so the check needs only Solana to match them.
  const verifyUrl =
    stampSignature && typeof window !== "undefined"
      ? `${location.origin}/v/${stampSignature}?l=${encodeLineKeys(counted)}`
      : null;
  const memo =
    hash && statement.lines.length > 0
      ? buildMemo({
          facts: hash,
          currency,
          period,
          to,
          totalLocal: statement.total.local,
          totalUsdCents: Math.round(statement.total.usd * 100),
          count: statement.total.count,
        })
      : null;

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

  function setName(sender: string, name: string) {
    const next = { ...names };
    if (name.trim()) next[sender] = name.slice(0, 60);
    else delete next[sender];
    setNamesRaw(Object.keys(next).length ? JSON.stringify(next) : "");
  }

  const ready = phase.kind === "ready";
  const hasLines = ready && statement.lines.length > 0;
  const showUsd = currency !== "usd";

  return (
    <div className="flex flex-col">
      {ready && scan && (
        <PrintPayslip
          address={address}
          holder={holder}
          currency={currency}
          period={period}
          from={from}
          to={to}
          statement={statement}
          months={summary.months}
          averageLocal={summary.averageLocal}
          averageUsd={summary.averageUsd}
          monthsWithIncome={summary.monthsWithIncome}
          names={names}
          facts={hash}
          stampSignature={stampSignature}
          verifyUrl={verifyUrl}
        />
      )}

      <div className="relative flex flex-col print:hidden">
        {ready && scan && !stampSignature && <ScreenWatermark />}
        {/* Title row */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h1 className="display text-[30px] leading-none sm:text-[32px]">
              Payslip for{" "}
              <a href={solscanAccount(address)} target="_blank" rel="noopener" title={address} className="hover:text-blue">
                {shortAddress(address)}
              </a>
            </h1>
            <p className="mt-3 text-[14px] text-muted">
              {scan ? `${formatDate(from)} to ${formatDate(to)}` : "Last 6 months"} · read from Solana · priced by
              CoinGecko
            </p>
            {ready && scan && !stampSignature && (
              <p className="mt-2 text-[14px] font-semibold text-red">
                Unverified preview. Stamp it with this wallet to make it proof.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-[14px] text-muted">
              Period
              <select
                value={period}
                onChange={(e) => setPeriod(Number(e.target.value) === 90 ? 90 : 180)}
                className="h-10 rounded-md border border-edge bg-paper px-2 text-[15px] text-ink"
              >
                {Object.entries(PERIODS).map(([d, label]) => (
                  <option key={d} value={d}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <CurrencySelect value={currency} onChange={pickCurrency} />
          </div>
        </div>

        {scan?.truncated && ready && (
          <p className="mt-6 rounded-md bg-[#fffbeb] px-3 py-2 text-[14px] text-warn">
            This wallet is very busy, so we read only its most recent {scan.scannedTransactions} transactions. Older
            payments may be missing.
          </p>
        )}

        {phase.kind === "scanning" && <Progress progress={phase.progress} />}
        {phase.kind === "pricing" && (
          <Panel className="mt-8">
            <p aria-live="polite" className="text-[16px]">
              Found {scan?.payments.length ?? 0} incoming payments. Pricing each one at the hour it arrived…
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
            <p className="text-[18px] font-semibold">No incoming payments in this period.</p>
            <p className="mt-2 max-w-[60ch] text-[15px] text-muted">
              We looked for tokens or SOL that someone else sent to this wallet. Swaps and transfers you made yourself
              don&apos;t count as income. Check the address is the one you get paid to
              {period === 90 ? ", or switch to the last 6 months" : ""}.
            </p>
          </Panel>
        )}

        {ready && lines.length > 0 && (
          <>
            {/* The payslip's own details and actions */}
            <div className="mt-8 grid gap-3 lg:grid-cols-[1fr_auto]">
              <Panel className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <label htmlFor="holder" className="shrink-0 text-[14px] text-muted">
                  Name on the payslip
                </label>
                <input
                  id="holder"
                  value={holder}
                  onChange={(e) => setHolder(e.target.value.slice(0, 80))}
                  placeholder="Your full name, as on your ID"
                  autoComplete="name"
                  className="h-10 min-w-0 flex-1 rounded-md border border-edge bg-paper px-3 text-[15px] focus-visible:outline-blue"
                />
              </Panel>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => window.print()}
                  disabled={!hasLines}
                  className="h-10 rounded-md bg-blue px-4 text-[15px] font-semibold text-white transition-[transform,background-color] hover:bg-navy active:scale-[0.97] disabled:bg-edge disabled:text-muted"
                >
                  Download PDF
                </button>
                <button
                  onClick={() =>
                    download(
                      `paystub-${address.slice(0, 6)}-${currency}.csv`,
                      toCsv(lines, counted, currency, names),
                      "text/csv;charset=utf-8",
                    )
                  }
                  className="h-10 rounded-md bg-surface px-4 text-[15px] font-semibold transition-[transform,background-color] hover:bg-edge active:scale-[0.97]"
                >
                  CSV
                </button>
                {!stampSignature && (
                  <StampButton
                    owner={address}
                    memo={memo}
                    disabled={!hasLines}
                    onStamped={(sig) => {
                      if (!hash) return;
                      setStampsRaw(JSON.stringify({ ...stamps, [hash]: sig }));
                      setJustStamped(true);
                    }}
                  />
                )}
              </div>
            </div>

            {stampSignature && verifyUrl && (
              <StampedBanner signature={stampSignature} verifyUrl={verifyUrl} animate={justStamped} />
            )}

            {statement.total.count === 0 ? (
              <Panel className="mt-3">
                <p className="text-[17px] font-semibold">None of the {lines.length} payments counted by default.</p>
                <p className="mt-2 max-w-[62ch] text-[15px] text-muted">
                  Each was under $1, had no reliable price, or came from you. Open <strong>Not counted</strong> below to
                  see why, and tick any that were income.
                </p>
                <CoinGeckoAttribution className="mt-4" />
              </Panel>
            ) : (
              <>
                <dl className="rise mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <Stat
                    label="Received, valued on the day"
                    value={formatMoney(statement.total.local, currency)}
                    sub={showUsd ? formatMoney(statement.total.usd, "usd") : undefined}
                    strong
                  />
                  <Stat
                    label="Monthly average"
                    value={formatMoney(summary.averageLocal, currency)}
                    sub={showUsd ? formatMoney(summary.averageUsd, "usd") : undefined}
                  />
                  <Stat
                    label="Months with income"
                    value={`${summary.monthsWithIncome} of ${summary.months.length}`}
                    sub={`${statement.total.count} payments`}
                  />
                  <Stat
                    label="Worth at today's prices"
                    value={formatMoney(statement.total.usdNow, "usd")}
                    sub="if every token were kept"
                  />
                </dl>

                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <Panel>
                    <h2 className="text-[15px] font-semibold">By month, in {currencyName(currency)}</h2>
                    <MonthChart months={summary.months} currency={currency} />
                  </Panel>
                  <Panel>
                    <h2 className="text-[15px] font-semibold">By token</h2>
                    <ul className="mt-5 flex flex-col gap-3">
                      {statement.byToken.slice(0, 5).map((t) => (
                        <li key={t.key} className="grid grid-cols-[5rem_1fr_auto] items-center gap-3 text-[14px]">
                          <span className="truncate font-medium">{t.label}</span>
                          <span className="h-3 bg-surface">
                            <span
                              className="grow-x block h-3 bg-blue"
                              style={{ width: `${(t.usd / Math.max(0.01, statement.byToken[0].usd)) * 100}%` }}
                            />
                          </span>
                          <span className="tabular">{formatMoney(t.local, currency)}</span>
                        </li>
                      ))}
                    </ul>
                    {statement.byToken.length > 5 && (
                      <p className="mt-3 text-[13px] text-muted">and {statement.byToken.length - 5} more tokens</p>
                    )}
                  </Panel>
                </div>
                <CoinGeckoAttribution className="mt-3" />
              </>
            )}

            <PaymentsTable
              counted={statement.lines}
              notCounted={notCounted}
              currency={currency}
              countedKeys={counted}
              names={names}
              onToggle={toggle}
            />

            {statement.bySender.length > 0 && (
              <section aria-labelledby="senders" className="mt-10">
                <h2 id="senders" className="text-[20px] font-semibold">
                  Who paid you
                </h2>
                <p className="mt-1 text-[14px] text-muted">
                  Name your payers and the names appear on your payslip. They stay in this browser.
                </p>
                <div className="mt-4 overflow-hidden rounded-xl border border-edge bg-paper">
                  <table className="w-full text-[15px]">
                    <thead className="bg-frame">
                      <tr className="text-left text-[13px] text-muted">
                        <th className="py-2.5 pl-4 font-semibold">Payer</th>
                        <th className="hidden py-2.5 font-semibold sm:table-cell">Name</th>
                        <th className="py-2.5 text-right font-semibold">Payments</th>
                        <th className="py-2.5 pr-4 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statement.bySender.slice(0, 15).map((r) => (
                        <tr key={r.key} className={"border-t border-rule" /* taste-skill-ignore: rows of a real table */}>
                          <td className="py-2 pl-4 align-middle">
                            {r.key !== "unknown" ? (
                              <a href={solscanAccount(r.key)} target="_blank" rel="noopener" className="hover:text-blue">
                                {shortAddress(r.key)}
                              </a>
                            ) : (
                              "Unknown"
                            )}
                            {r.key !== "unknown" && (
                              <NameInput
                                className="mt-1 sm:hidden"
                                sender={r.key}
                                value={names[r.key] ?? ""}
                                onChange={setName}
                              />
                            )}
                          </td>
                          <td className="hidden py-2 pr-3 sm:table-cell">
                            {r.key !== "unknown" && (
                              <NameInput sender={r.key} value={names[r.key] ?? ""} onChange={setName} />
                            )}
                          </td>
                          <td className="py-2 text-right tabular">{r.count}</td>
                          <td className="py-2 pr-4 text-right tabular">{formatMoney(r.local, currency)}</td>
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
    </div>
  );
}

function NameInput({
  sender,
  value,
  onChange,
  className = "",
}: {
  sender: string;
  value: string;
  onChange: (sender: string, name: string) => void;
  className?: string;
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(sender, e.target.value)}
      placeholder="Add a name, e.g. Superteam"
      aria-label={`Name for ${shortAddress(sender)}`}
      className={`h-9 w-full max-w-[16rem] rounded-md bg-surface px-2 text-[14px] placeholder:text-muted focus-visible:bg-paper focus-visible:outline-blue ${className}`}
    />
  );
}

function StampedBanner({ signature, verifyUrl, animate }: { signature: string; verifyUrl: string; animate: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative mt-3 overflow-hidden rounded-xl border-2 border-red bg-paper p-5 pr-44 sm:pr-52">
      <p className="text-[17px] font-semibold">Stamped on Solana</p>
      <p className="mt-1 max-w-[60ch] text-[14px] text-muted">
        Anyone with this link can rebuild your payslip from the blockchain and see it matches. It&apos;s on the PDF
        too. Stamp transaction <StampLink signature={signature} />.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => {
            navigator.clipboard.writeText(verifyUrl).then(() => setCopied(true));
          }}
          className="h-9 rounded-md bg-ink px-3 text-[14px] font-semibold text-white hover:bg-navy"
        >
          {copied ? "Link copied" : "Copy check link"}
        </button>
        <a
          href={verifyUrl}
          className="flex h-9 items-center rounded-md bg-surface px-3 text-[14px] font-semibold hover:bg-edge"
        >
          Open it
        </a>
      </div>
      <Stamp animate={animate} className="absolute right-3 top-1/2 -mt-[4.5rem] sm:-mt-20" />
    </div>
  );
}

function MonthChart({
  months,
  currency,
}: {
  months: { key: string; usd: number; local: number | null }[];
  currency: Currency;
}) {
  const vals = months.map((m) => m.local ?? m.usd);
  const max = Math.max(...vals, 0.01);
  return (
    <div className="mt-6 flex h-[180px] items-end gap-2" role="img" aria-label="Income by month">
      {months.map((m, i) => (
        <div key={m.key} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2">
          <span className="text-[12px] tabular text-muted">{vals[i] > 0 ? formatMoney(m.local, currency) : "–"}</span>
          <div
            className={`grow-bar w-full max-w-16 ${vals[i] > 0 ? "bg-blue" : "bg-edge"}`}
            style={{ height: `${Math.max(2, (vals[i] / max) * 120)}px`, animationDelay: `${i * 60}ms` }}
          />
          <span className="text-[12px] text-muted">{formatMonth(m.key).slice(0, 3)}</span>
        </div>
      ))}
    </div>
  );
}

function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-edge bg-paper p-5 ${className}`}>{children}</div>;
}

function Stat({ label, value, sub, strong = false }: { label: string; value: string; sub?: string; strong?: boolean }) {
  return (
    <div
      className={`rounded-xl p-4 sm:p-5 ${strong ? "border-2 border-blue bg-paper text-blue" : "border border-edge bg-paper"}`}
    >
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="display mt-2 text-[30px] leading-none tabular sm:text-[38px]">{value}</dd>
      {sub && <dd className="mt-2 text-[13px] tabular text-muted">{sub}</dd>}
    </div>
  );
}

function Bar({ pct }: { pct: number }) {
  return (
    <div className="mt-4 h-2 bg-surface" aria-hidden>
      <div className="h-2 bg-blue transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Progress({ progress }: { progress: ScanProgress | null }) {
  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 4;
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
        This runs in your browser, straight from Solana. A busy wallet takes about a minute.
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
  names,
  onToggle,
}: {
  counted: ValuedPayment[];
  notCounted: ValuedPayment[];
  currency: Currency;
  countedKeys: Set<string>;
  names: PayerNames;
  onToggle: (l: ValuedPayment) => void;
}) {
  const [tab, setTab] = useState<"counted" | "not">(counted.length === 0 && notCounted.length > 0 ? "not" : "counted");
  const [shown, setShown] = useState(PAGE);
  const all = tab === "counted" ? counted : notCounted;
  const rows = all.slice(0, shown);
  const tabs = [
    ["counted", `Counted (${counted.length})`],
    ["not", `Not counted (${notCounted.length})`],
  ] as const;
  const who = (a: string | null) => (a ? names[a] || shortAddress(a) : "unknown");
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
        <div role="tablist" aria-label="Payments" className="flex gap-5 text-[15px]">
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
              <th className="w-10 py-2.5 pl-4">
                <span className="sr-only">Counted</span>
              </th>
              <th className="py-2.5 pl-2 font-semibold">Received</th>
              <th className="hidden py-2.5 font-semibold md:table-cell">From</th>
              <th className="py-2.5 pr-4 text-right font-semibold">Value</th>
              <th className="hidden py-2.5 pr-4 text-right font-semibold lg:table-cell">Worth now</th>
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
                <tr
                  key={l.id}
                  className={"border-t border-rule align-top" /* taste-skill-ignore: rows of a real table */}
                >
                  <td className="py-3 pl-4">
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
                      {formatAmount(l.amount)} {l.symbol ?? shortAddress(l.mint)}
                    </span>
                    <a
                      href={solscanTx(l.signature)}
                      target="_blank"
                      rel="noopener"
                      className="block text-[13px] text-muted hover:text-blue"
                    >
                      {formatTime(l.blockTime)}
                    </a>
                    <span className="block text-[13px] text-muted md:hidden">from {who(l.from)}</span>
                    {l.note && !isCounted && <span className="mt-1 block text-[13px] text-warn">{l.note}</span>}
                  </td>
                  <td className="hidden py-3 pr-3 md:table-cell">
                    {l.from ? (
                      <a href={solscanAccount(l.from)} target="_blank" rel="noopener" className="hover:text-blue">
                        {who(l.from)}
                      </a>
                    ) : (
                      <span className="text-muted">Unknown</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 text-right tabular">
                    <span className={isCounted ? "" : "text-muted"}>{formatMoney(l.local, currency)}</span>
                    {currency !== "usd" && l.usd !== null && (
                      <span className="block text-[13px] text-muted">{formatMoney(l.usd, "usd")}</span>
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
          className="mt-3 h-10 w-full rounded-md bg-surface text-[15px] font-medium hover:bg-edge"
        >
          Show all {all.length}
        </button>
      )}
    </section>
  );
}
