import { money, type ValuedPayment } from "./valuation";

/** A short stable key for a line, used to record the user's ticks in links. */
export function lineKey(p: Pick<ValuedPayment, "signature" | "mint">): string {
  return `${p.signature.slice(0, 12)}${p.mint.slice(0, 4)}`;
}

/** Lines that count: the defaults, flipped wherever the user toggled them. */
export function includedLines(lines: ValuedPayment[], toggled: Set<string>): ValuedPayment[] {
  return lines.filter((l) => l.usd !== null && l.includedByDefault !== toggled.has(lineKey(l)));
}

export type Totals = { usd: number; local: number | null; usdNow: number | null; count: number };

function sum(lines: ValuedPayment[]): Totals {
  let usd = 0;
  let local: number | null = 0;
  let usdNow: number | null = 0;
  for (const l of lines) {
    usd += l.usd ?? 0;
    local = local === null || l.local === null ? null : local + l.local;
    usdNow = usdNow === null || l.usdNow === null ? null : usdNow + l.usdNow;
  }
  return {
    usd: money(usd),
    local: local === null ? null : money(local),
    usdNow: usdNow === null ? null : money(usdNow),
    count: lines.length,
  };
}

/** "2026-11" in UTC. */
export function monthOf(blockTime: number): string {
  return new Date(blockTime * 1000).toISOString().slice(0, 7);
}

export type Group = Totals & { key: string; label: string };

function groupBy(lines: ValuedPayment[], keyOf: (l: ValuedPayment) => string, labelOf: (l: ValuedPayment) => string) {
  const map = new Map<string, ValuedPayment[]>();
  for (const l of lines) {
    const k = keyOf(l);
    map.set(k, [...(map.get(k) ?? []), l]);
  }
  return [...map.entries()].map(([key, ls]): Group => ({ key, label: labelOf(ls[0]), ...sum(ls) }));
}

export type Statement = {
  total: Totals;
  byMonth: Group[];
  byToken: Group[];
  bySender: Group[];
  lines: ValuedPayment[];
};

export function buildStatement(included: ValuedPayment[]): Statement {
  const lines = [...included].sort((a, b) => b.blockTime - a.blockTime);
  return {
    total: sum(lines),
    byMonth: groupBy(lines, (l) => monthOf(l.blockTime), (l) => monthOf(l.blockTime)).sort((a, b) =>
      b.key.localeCompare(a.key),
    ),
    byToken: groupBy(lines, (l) => l.mint, (l) => l.symbol ?? l.mint.slice(0, 6)).sort((a, b) => b.usd - a.usd),
    bySender: groupBy(lines, (l) => l.from ?? "unknown", (l) => l.from ?? "Unknown").sort((a, b) => b.usd - a.usd),
    lines,
  };
}

/** The periods a payslip can cover, in days. */
export const PERIODS = { 90: "Last 3 months", 180: "Last 6 months" } as const;
export type PeriodDays = keyof typeof PERIODS;

export function isPeriod(n: number): n is PeriodDays {
  return n === 90 || n === 180;
}

/** Lines received in the `days` before `now` (unix seconds). */
export function withinPeriod(lines: ValuedPayment[], days: PeriodDays, now: number): ValuedPayment[] {
  const since = now - days * 86_400;
  return lines.filter((l) => l.blockTime >= since && l.blockTime <= now);
}

export type MonthRow = { key: string; usd: number; local: number | null; count: number };

/**
 * Every calendar month (UTC) the period touches, oldest first, with zero for
 * months nothing arrived, plus the monthly average over those months. A
 * landlord reads gaps as clearly as income, so empty months are shown.
 */
export function monthlySummary(statement: Statement, days: PeriodDays, now: number) {
  const start = new Date((now - days * 86_400) * 1000);
  const end = new Date(now * 1000);
  const keys: string[] = [];
  for (let y = start.getUTCFullYear(), m = start.getUTCMonth(); ; m++) {
    if (m === 12) {
      m = 0;
      y++;
    }
    const key = `${y}-${String(m + 1).padStart(2, "0")}`;
    keys.push(key);
    if (y === end.getUTCFullYear() && m === end.getUTCMonth()) break;
  }
  const byKey = new Map(statement.byMonth.map((g) => [g.key, g]));
  const hasLocal = statement.total.local !== null;
  const months: MonthRow[] = keys.map((key) => {
    const g = byKey.get(key);
    return { key, usd: g?.usd ?? 0, local: g ? g.local : hasLocal ? 0 : null, count: g?.count ?? 0 };
  });
  // Average over the period's length in months (days / 30), not over calendar
  // months touched, so a period that clips two partial months isn't understated.
  const monthsInPeriod = days / 30;
  return {
    months,
    monthsWithIncome: months.filter((m) => m.count > 0).length,
    averageUsd: money(statement.total.usd / monthsInPeriod),
    averageLocal: statement.total.local === null ? null : money(statement.total.local / monthsInPeriod),
  };
}

/** Name the user gave a sender address, else the address itself. */
export type PayerNames = Record<string, string>;

const CSV_HEADER = [
  "Date (UTC)",
  "Token",
  "Amount",
  "Token price (USD)",
  "Value (USD)",
  "Exchange rate",
  "Value",
  "Currency",
  "Worth now (USD)",
  "Sender",
  "Sender address",
  "Counted",
  "Transaction",
];

function csvCell(v: string | number | null): string {
  if (v === null) return "";
  let s = String(v);
  // Stop spreadsheets from running a cell as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Every line, counted or not, as CSV for an accountant or a spreadsheet. */
export function toCsv(
  lines: ValuedPayment[],
  counted: Set<string>,
  currency: string,
  names: PayerNames = {},
): string {
  const rows = [...lines]
    .sort((a, b) => a.blockTime - b.blockTime)
    .map((l) => [
      new Date(l.blockTime * 1000).toISOString().replace("T", " ").slice(0, 16),
      l.symbol ?? l.mint,
      l.amount,
      l.priceUsd,
      l.usd,
      l.fxRate,
      l.local,
      currency.toUpperCase(),
      l.usdNow,
      (l.from && names[l.from]) || "",
      l.from,
      counted.has(lineKey(l)) ? "yes" : "no",
      `https://solscan.io/tx/${l.signature}`,
    ]);
  return [CSV_HEADER, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
