"use client";

import { Connection, type ParsedTransactionWithMeta } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { TOTAL_TOLERANCE, decodeLineKeys, factsHash, totalsAgree } from "@/lib/anchor";
import { MAX_TX_VERSION, scanPayments } from "@/lib/chain";
import { currencyName } from "@/lib/currencies";
import { formatAmount, formatDate, formatMoney, formatTime, shortAddress, solscanAccount, solscanTx } from "@/lib/format";
import { buildStatement, lineKey, PERIODS, withinPeriod, type Statement } from "@/lib/statement";
import type { ValuedPayment } from "@/lib/valuation";
import { readStampTx, type StampTx } from "@/lib/verify";
import { CoinGeckoAttribution } from "./chrome";
import { Stamp } from "./stamp";

type Check = "pending" | "pass" | "fail" | "unknown";

type State = {
  read: Check;
  stampTx: StampTx | null;
  scan: Check;
  scanned: number;
  missing: number;
  facts: Check;
  values: Check;
  statement: Statement | null;
  error: string | null;
};

const initial: State = {
  read: "pending",
  stampTx: null,
  scan: "pending",
  scanned: 0,
  missing: 0,
  facts: "pending",
  values: "pending",
  statement: null,
  error: null,
};

export function VerifyView({ signature, lineKeys }: { signature: string; lineKeys: string | null }) {
  const [s, setS] = useState<State>(initial);

  useEffect(() => {
    let cancelled = false;
    const set = (patch: Partial<State>) => !cancelled && setS((prev) => ({ ...prev, ...patch }));
    const conn = new Connection(`${location.origin}/api/rpc`, { commitment: "confirmed", disableRetryOnRateLimit: true });

    (async () => {
      // 1. The stamp itself.
      const tx = (await conn.getParsedTransaction(signature, {
        maxSupportedTransactionVersion: MAX_TX_VERSION,
        commitment: "confirmed",
      })) as ParsedTransactionWithMeta | null;
      const stampTx = readStampTx(tx);
      if (!stampTx) {
        set({
          read: "fail",
          scan: "unknown",
          facts: "unknown",
          values: "unknown",
          error: "This transaction isn't a Paystub stamp, or it hasn't confirmed yet.",
        });
        return;
      }
      set({ read: "pass", stampTx });
      const { stamp, owner } = stampTx;

      // 2. The wallet's payments in the stamped period, read again from Solana.
      const result = await scanPayments(conn, owner, {
        now: stamp.to,
        onProgress: (p) => p.stage === "transactions" && set({ scanned: p.done }),
      });
      const wanted = decodeLineKeys(lineKeys);
      const inPeriod = result.payments.filter((p) => p.blockTime > stamp.to - stamp.period * 86_400);
      const counted = inPeriod.filter((p) => wanted.has(lineKey(p)));
      const missing = wanted.size - counted.length;
      set({ scan: missing === 0 ? "pass" : "fail", missing });

      // 3. The fingerprint, from chain facts only.
      const hash = await factsHash(owner, stamp.period, stamp.to, counted);
      const factsOk = hash === stamp.facts && counted.length === stamp.count;
      set({ facts: factsOk ? "pass" : "fail" });

      // 4. The values, priced again by CoinGecko.
      const res = await fetch("/api/value", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currency: stamp.currency, payments: counted }),
      });
      const body = res.ok ? await res.json() : null;
      if (!body?.lines) {
        set({ values: "unknown" });
        return;
      }
      const lines = withinPeriod(body.lines as ValuedPayment[], stamp.period, stamp.to);
      const unpriced = lines.filter((l) => l.usd === null).length;
      const statement = buildStatement(lines.filter((l) => l.usd !== null));
      const usdOk = totalsAgree(stamp.totalUsdCents, Math.round(statement.total.usd * 100));
      const localOk =
        stamp.totalLocal === null || statement.total.local === null
          ? true
          : totalsAgree(stamp.totalLocal, Math.round(statement.total.local));
      set({ statement, values: unpriced > 0 ? "unknown" : usdOk && localOk ? "pass" : "fail" });
    })().catch((e) =>
      set({
        error: /429|too many/i.test(e instanceof Error ? e.message : "")
          ? "Solana is busy right now. Wait a minute and reload to check again."
          : "Couldn't finish the check. Reload to try again.",
      }),
    );
    return () => {
      cancelled = true;
    };
  }, [signature, lineKeys]);

  const stamp = s.stampTx?.stamp;
  const verified = s.read === "pass" && s.scan === "pass" && s.facts === "pass" && s.values !== "fail";
  const failed = s.read === "fail" || s.scan === "fail" || s.facts === "fail" || s.values === "fail";
  const c = stamp?.currency ?? "usd";

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-xl border border-edge bg-paper p-6 sm:p-8">
        <h1 className="display text-[30px] leading-none sm:text-[32px]">
          {s.stampTx ? (
            <>
              Payslip for{" "}
              <a href={solscanAccount(s.stampTx.owner)} target="_blank" rel="noopener" className="hover:text-blue">
                {shortAddress(s.stampTx.owner)}
              </a>
            </>
          ) : (
            "Checking a payslip"
          )}
        </h1>
        {stamp && (
          <p className="mt-3 text-[14px] text-muted">
            {PERIODS[stamp.period]}: {formatDate(stamp.to - stamp.period * 86_400)} to {formatDate(stamp.to)} · in{" "}
            {currencyName(stamp.currency)} · stamped{" "}
            {s.stampTx?.stampedAt ? formatTime(s.stampTx.stampedAt) : ""} in{" "}
            <a href={solscanTx(signature)} target="_blank" rel="noopener" className="underline underline-offset-2">
              {shortAddress(signature)}
            </a>
          </p>
        )}

        {stamp && (
          <div className="mt-6 grid gap-3 sm:max-w-[60%] sm:grid-cols-2">
            <div>
              <p className="text-[13px] text-muted">Stamped total</p>
              <p className="display mt-1 text-[38px] leading-none tabular text-blue">
                {stamp.totalLocal === null ? formatMoney(stamp.totalUsdCents / 100, "usd") : formatMoney(stamp.totalLocal, c)}
              </p>
              {c !== "usd" && (
                <p className="mt-1 text-[13px] tabular text-muted">{formatMoney(stamp.totalUsdCents / 100, "usd")}</p>
              )}
            </div>
            <div>
              <p className="text-[13px] text-muted">Payments</p>
              <p className="display mt-1 text-[38px] leading-none tabular">{stamp.count}</p>
            </div>
          </div>
        )}

        <ol className="mt-8 flex flex-col gap-3 text-[15px]">
          <Step
            state={s.read}
            label={
              s.read === "fail"
                ? "No Paystub stamp in this transaction"
                : "Stamp found on Solana, signed by the wallet it covers"
            }
          />
          <Step
            state={s.scan}
            label={
              s.scan === "fail"
                ? `${s.missing} counted payment${s.missing === 1 ? "" : "s"} could not be found in the wallet's history`
                : `Payments read again from Solana${s.scanned ? ` (${s.scanned} transactions)` : ""}`
            }
          />
          <Step
            state={s.facts}
            label={
              s.facts === "fail"
                ? "Fingerprint does not match: the payslip was changed after it was stamped"
                : "Fingerprint matches: the same payments, amounts and times"
            }
          />
          <Step
            state={s.values}
            label={
              s.values === "fail"
                ? `Values differ by more than ${TOTAL_TOLERANCE * 100}% when priced again by CoinGecko`
                : s.values === "unknown"
                  ? "Values couldn't all be re-priced (CoinGecko's free data covers the last 180 days)"
                  : `Values re-priced by CoinGecko agree${s.statement ? `: ${formatMoney(s.statement.total.local ?? s.statement.total.usd, s.statement.total.local === null ? "usd" : c)}` : ""}`
            }
          />
        </ol>

        {s.error && (
          <p role="alert" className="mt-4 text-[15px] text-red">
            {s.error}
          </p>
        )}
        {failed && (
          <p role="alert" className="mt-6 text-[17px] font-semibold text-red">
            Don&apos;t rely on this payslip. Ask the person for a new one.
          </p>
        )}

        {verified && (
          <Stamp
            bottom={s.stampTx?.stampedAt ? formatDate(s.stampTx.stampedAt) : undefined}
            className="absolute right-4 top-6 sm:right-10 sm:top-10 sm:!size-48"
          />
        )}
      </div>

      {s.statement && s.statement.lines.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-edge bg-paper">
          <table className="w-full text-[15px]">
            <thead className="bg-frame text-left text-[13px] text-muted">
              <tr>
                <th className="py-2.5 pl-4 font-semibold">Received</th>
                <th className="hidden py-2.5 font-semibold sm:table-cell">From</th>
                <th className="py-2.5 pr-4 text-right font-semibold">Value</th>
              </tr>
            </thead>
            <tbody>
              {s.statement.lines.map((l) => (
                <tr key={l.id} className={"border-t border-rule align-top" /* taste-skill-ignore: rows of a real table */}>
                  <td className="py-3 pl-4">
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
                  </td>
                  <td className="hidden py-3 sm:table-cell">{shortAddress(l.from)}</td>
                  <td className="py-3 pr-4 text-right tabular">
                    {formatMoney(l.local, c)}
                    {c !== "usd" && <span className="block text-[13px] text-muted">{formatMoney(l.usd, "usd")}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {s.statement && <CoinGeckoAttribution />}
    </div>
  );
}

function Step({ state, label }: { state: Check; label: string }) {
  const mark = { pending: "…", pass: "✓", fail: "✗", unknown: "–" }[state];
  const tone = {
    pending: "bg-surface text-muted",
    pass: "bg-good text-white",
    fail: "bg-red text-white",
    unknown: "bg-edge text-ink",
  }[state];
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden className={`grid size-6 shrink-0 place-items-center rounded-full text-[13px] font-bold ${tone}`}>
        {mark}
      </span>
      <span className={state === "pending" ? "text-muted" : ""}>
        <span className="sr-only">{state === "pending" ? "Checking: " : state === "pass" ? "Passed: " : state === "fail" ? "Failed: " : "Not checked: "}</span>
        {label}
      </span>
    </li>
  );
}
