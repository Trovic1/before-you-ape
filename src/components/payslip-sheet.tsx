import { buildStatement } from "@/lib/statement";
import { formatDate, formatMoney, formatMonth, formatAmount, formatTime } from "@/lib/format";
import type { Currency, ValuedPayment } from "@/lib/valuation";

/** A compact payslip, the way the PDF prints it. Used as the picture on the home page. */
export function PayslipSheet({
  lines,
  currency,
  holder,
  className = "",
  stamp,
}: {
  lines: ValuedPayment[];
  currency: Currency;
  holder: string;
  className?: string;
  /** Rendered in the sign-off corner, where a stamp goes. */
  stamp?: React.ReactNode;
}) {
  const s = buildStatement(lines);
  const first = Math.min(...lines.map((l) => l.blockTime));
  const last = Math.max(...lines.map((l) => l.blockTime));
  return (
    <figure data-ui className={`bg-paper p-5 text-ink sm:p-7 ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="display text-[34px] sm:text-[42px]">Payslip</p>
          <p className="mt-2 text-[13px] text-muted">
            {holder} · {formatDate(first)} to {formatDate(last)}
          </p>
        </div>
        <p className="text-right text-[13px] font-semibold">Paystub</p>
      </div>

      <div className="mt-5 bg-surface p-4">
        <p className="text-[13px] text-muted">Received, valued on the day</p>
        <p className="display mt-1 text-[44px] tabular sm:text-[52px]">{formatMoney(s.total.local, currency)}</p>
        <p className="mt-1 text-[13px] tabular text-muted">
          {currency !== "usd" && `${formatMoney(s.total.usd, "usd")} · `}
          {s.total.count} payments
        </p>
      </div>

      <table className="mt-4 w-full text-[13px] tabular">
        <caption className="sr-only">Payments</caption>
        <tbody>
          {s.lines.map((l) => (
            <tr key={l.id}>
              <td className="py-2 pr-2 align-top">
                <span className="font-medium">
                  {formatAmount(l.amount)} {l.symbol}
                </span>
                <span className="block text-muted">{formatTime(l.blockTime)}</span>
              </td>
              <td className="py-2 text-right align-top">
                {formatMoney(l.local, currency)}
                {currency !== "usd" && <span className="block text-muted">{formatMoney(l.usd, "usd")}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="mt-3 flex justify-between gap-3 text-[12px] text-muted">
        <span>{s.byMonth.map((m) => formatMonth(m.key)).reverse().join(", ")}</span>
        <span>Prices: CoinGecko</span>
      </figcaption>
      {stamp && (
        <div className="relative mt-4 flex min-h-[150px] items-end bg-surface p-4 sm:min-h-[170px]">
          <p className="max-w-[20ch] text-[13px] text-muted">Anyone can check this payslip against Solana with its link.</p>
          <div className="absolute bottom-2 right-3">{stamp}</div>
        </div>
      )}
    </figure>
  );
}
