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
