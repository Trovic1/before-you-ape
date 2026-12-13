import { PrintWatermark } from "./watermark";
import { currencyName, type Currency } from "@/lib/currencies";
import { formatAmount, formatDate, formatMoney, formatMonth, formatTime, shortAddress } from "@/lib/format";
import type { MonthRow, PayerNames, PeriodDays, Statement } from "@/lib/statement";
import { PERIODS } from "@/lib/statement";

/**
 * The payslip as it prints (and saves as PDF): one A4 document with a
 * letterhead, the summary a landlord reads first, then every counted payment.
 * Hidden on screen; the screen view is hidden in print.
 */
export function PrintPayslip({
  address,
  holder,
  currency,
  period,
  from,
  to,
  statement,
  months,
  averageLocal,
  averageUsd,
  monthsWithIncome,
  names,
  facts,
  stampSignature,
  verifyUrl,
}: {
  address: string;
  holder: string;
  currency: Currency;
  period: PeriodDays;
  from: number;
  to: number;
  statement: Statement;
  months: MonthRow[];
  averageLocal: number | null;
  averageUsd: number;
  monthsWithIncome: number;
  names: PayerNames;
  facts: string | null;
  stampSignature: string | null;
  verifyUrl: string | null;
}) {
  const showUsd = currency !== "usd";
  const name = (a: string | null) => (a && names[a]) || shortAddress(a);
  return (
    <article className="hidden text-[10pt] leading-snug text-ink print:block">
      {!stampSignature && <PrintWatermark />}
      {!stampSignature && (
        <p className="mb-4 bg-red/10 px-3 py-2 text-[9pt] font-semibold text-red" style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}>
          Unverified preview. This payslip has not been stamped by the wallet it covers, so it does not prove the
          wallet belongs to the person named.
        </p>
      )}
      <header className="flex items-start justify-between gap-6">
        <div>
          <p className="display text-[30pt] leading-none">Payslip</p>
          <p className="mt-2 text-[10pt]">
            {PERIODS[period]}: {formatDate(from)} to {formatDate(to)}
          </p>
        </div>
        <div className="text-right">
          <p className="display text-[18pt] leading-none">Paystub</p>
          <p className="mt-1 text-[8pt] text-muted">Income statement from the Solana blockchain</p>
        </div>
      </header>

      <section className="mt-5 grid grid-cols-2 gap-6">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted">Prepared for</dt>
          <dd className="font-semibold">{holder || "Not given"}</dd>
          <dt className="text-muted">Wallet</dt>
          <dd className="break-all">{address}</dd>
          <dt className="text-muted">Currency</dt>
          <dd>
            {currencyName(currency)} ({currency.toUpperCase()})
          </dd>
        </dl>
        <div className="bg-surface p-4">
          <p className="text-muted">Received in the period, valued on the day</p>
          <p className="display mt-1 text-[26pt] leading-none">{formatMoney(statement.total.local, currency)}</p>
          {showUsd && <p className="mt-1">{formatMoney(statement.total.usd, "usd")}</p>}
          <p className="mt-2">
            Monthly average {formatMoney(averageLocal, currency)}
            {showUsd && ` (${formatMoney(averageUsd, "usd")})`} · paid in {monthsWithIncome} of {months.length}{" "}
            months · {statement.total.count} payments
          </p>
        </div>
      </section>

      <div className="mt-5 grid grid-cols-2 gap-6">
        <section>
          <h2 className="text-[11pt] font-semibold">By month</h2>
          <table className="mt-2 w-full">
            <tbody>
              {months.map((m) => (
                <tr key={m.key} className="border-b border-rule">
                  <td className="py-1">{formatMonth(m.key)}</td>
                  <td className="py-1 text-right tabular">{formatMoney(m.local, currency)}</td>
                  {showUsd && <td className="py-1 text-right tabular text-muted">{formatMoney(m.usd, "usd")}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h2 className="text-[11pt] font-semibold">By payer</h2>
          <table className="mt-2 w-full">
            <tbody>
              {statement.bySender.slice(0, 12).map((g) => (
                <tr key={g.key} className="border-b border-rule">
                  <td className="py-1">{g.key === "unknown" ? "Unknown" : name(g.key)}</td>
                  <td className="py-1 text-right tabular">{g.count}</td>
                  <td className="py-1 text-right tabular">{formatMoney(g.local, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>

      <section className="mt-6">
        <h2 className="text-[11pt] font-semibold">Payments counted</h2>
        <table className="mt-2 w-full text-[9pt]">
          <thead>
            <tr className="border-b border-edge text-left text-muted">
              <th className="py-1 font-semibold">Received (UTC)</th>
              <th className="py-1 font-semibold">Amount</th>
              <th className="py-1 font-semibold">From</th>
              <th className="py-1 text-right font-semibold">Price (USD)</th>
              <th className="py-1 text-right font-semibold">Value</th>
              {showUsd && <th className="py-1 text-right font-semibold">USD</th>}
              <th className="py-1 pl-2 font-semibold">Transaction</th>
            </tr>
          </thead>
          <tbody>
            {[...statement.lines].reverse().map((l) => (
              <tr key={l.id} className="break-inside-avoid border-b border-rule">
                <td className="py-1">{formatTime(l.blockTime)}</td>
                <td className="py-1">
                  {formatAmount(l.amount)} {l.symbol ?? shortAddress(l.mint)}
                </td>
                <td className="py-1">{name(l.from)}</td>
                <td className="py-1 text-right tabular">
                  {l.priceUsd === null ? "–" : `$${l.priceUsd < 1 ? l.priceUsd.toPrecision(4) : l.priceUsd.toFixed(2)}`}
                </td>
                <td className="py-1 text-right tabular">{formatMoney(l.local, currency)}</td>
                {showUsd && <td className="py-1 text-right tabular">{formatMoney(l.usd, "usd")}</td>}
                <td className="py-1 pl-2">{shortAddress(l.signature)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="mt-5 break-inside-avoid bg-surface p-4">
        <div>
          <h2 className="text-[11pt] font-semibold">How to check this payslip</h2>
          {stampSignature && verifyUrl ? (
            <>
              <p className="mt-1">
                The wallet owner stamped this payslip on Solana in transaction {shortAddress(stampSignature)}. Open the
                link below: it rebuilds the payslip from the blockchain and CoinGecko and checks it matches.
              </p>
              <p className="mt-2 break-all font-semibold">{verifyUrl}</p>
            </>
          ) : (
            <p className="mt-1">
              Not stamped, so this is a preview only: anyone can make one for any wallet. Ask the wallet owner for a
              stamped copy, which carries a check link. Every payment above can still be looked up on any Solana
              explorer, such as solscan.io.
            </p>
          )}
          {facts && <p className="mt-2 break-all text-[8pt] text-muted">Fingerprint (SHA-256): {facts}</p>}
        </div>
      </section>

      <footer className="mt-3 text-[7.5pt] text-muted">
        Each payment is valued at the CoinGecko price for its token in the hour it arrived, converted at that
        day&apos;s USD to {currency.toUpperCase()} rate. Swaps, payments from the wallet itself and payments the
        owner unticked are not counted. Price data provided by CoinGecko (coingecko.com). Proof of income received,
        not tax or financial advice.
      </footer>
    </article>
  );
}
