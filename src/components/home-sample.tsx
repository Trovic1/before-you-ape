"use client";

import { useState } from "react";
import { currencyName } from "@/lib/currencies";
import {
  formatAmount,
  formatMoney,
  formatMonth,
  formatTime,
} from "@/lib/format";
import { SAMPLE_WALLET } from "@/lib/sample";
import { buildStatement } from "@/lib/statement";
import { CurrencySelect } from "./currency-select";
import { PayslipSheet } from "./payslip-sheet";
import { useSample } from "./sample-context";
import { Stamp } from "./stamp";

/** The visitor's currency: it prices the example below, and later their own payslip. */
export function HeroCurrency() {
  const { currency, setCurrency, loading } = useSample();
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <CurrencySelect
        tone="blue"
        label="Your currency"
        value={currency}
        onChange={setCurrency}
      />
      <span aria-live="polite" className="text-[14px] text-white/85">
        {loading ? "Repricing the example…" : ""}
      </span>
    </div>
  );
}

export function HeroSample() {
  const { lines, linesCurrency: c } = useSample();
  const [stamps, setStamps] = useState(0);
  return (
    <div className="relative mx-auto max-w-[440px] px-2 lg:mr-8 lg:px-0">
      <div data-tilt="14" className="relative rotate-[2deg] lg:rotate-[4deg]">
        <span aria-hidden className="glare" />
        <div className="shutter overflow-hidden">
          <PayslipSheet
            lines={lines}
            currency={c}
            holder={SAMPLE_WALLET}
            stamp={
              <button
                type="button"
                onClick={() => setStamps((n) => n + 1)}
                aria-label="Stamp it again"
                className="block rounded-full"
              >
                <Stamp key={stamps} bottom="Example" className={stamps ? "" : "[animation-delay:1.3s]"} />
              </button>
            }
          />
        </div>
      </div>
    </div>
  );
}

export function SampleShowcase() {
  const { lines, linesCurrency: c } = useSample();
  const name = currencyName(c);
  const sample = buildStatement(lines);
  const months = [...sample.byMonth].reverse();
  const maxMonth = Math.max(...months.map((m) => m.local ?? 0), 1);
  const jup = lines[0];
  return (
    <ul className="mt-14 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-px-[var(--margin)] px-[var(--margin)] pb-4 [scrollbar-width:thin] md:grid md:grid-cols-2 md:overflow-visible xl:grid-cols-4">
      <li
        data-reveal="0"
        className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none"
      >
        <div data-ui data-tilt="10" className="relative h-[300px] bg-paper p-6 text-ink">
                <span aria-hidden className="glare" />
          <p className="text-[16px] font-semibold">By month, in {name}</p>
          <div className="mt-6 flex h-[180px] items-end gap-6">
            {months.map((m) => (
              <div
                key={m.key}
                className="flex flex-1 flex-col items-center justify-end gap-2"
              >
                <span className="text-[14px] tabular">
                  {formatMoney(m.local, c)}
                </span>
                <div
                  className="w-full bg-blue"
                  style={{ height: `${((m.local ?? 0) / maxMonth) * 120}px` }}
                />
                <span className="text-[13px] text-muted">
                  {formatMonth(m.key)}
                </span>
              </div>
            ))}
          </div>
        </div>
        <h3 className="mt-4 text-[18px] font-semibold">
          Totals by month, token and sender
        </h3>
      </li>
      <li
        data-reveal="1"
        className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none"
      >
        <div data-ui data-tilt="10" className="relative h-[300px] bg-paper p-6 text-ink">
                <span aria-hidden className="glare" />
          <p className="text-[16px] font-semibold">
            {formatAmount(jup.amount)} {jup.symbol} received
          </p>
          <p className="mt-1 text-[14px] text-muted">
            {formatTime(jup.blockTime)}
          </p>
          <dl className="mt-6 grid grid-cols-[1fr_auto] gap-y-3 text-[16px] tabular">
            <dt className="text-muted">Price that hour</dt>
            <dd>${(jup.priceUsd ?? 0).toFixed(4)}</dd>
            <dt className="text-muted">Value in dollars</dt>
            <dd>{formatMoney(jup.usd, "usd")}</dd>
            <dt className="text-muted">
              {c.toUpperCase()} per US dollar that day
            </dt>
            <dd>{formatMoney(jup.fxRate, c)}</dd>
            <dt className="font-semibold">Value in {name}</dt>
            <dd className="font-semibold">{formatMoney(jup.local, c)}</dd>
          </dl>
        </div>
        <h3 className="mt-4 text-[18px] font-semibold">
          Each payment priced at its own hour
        </h3>
      </li>
      <li
        data-reveal="2"
        className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none"
      >
        <div data-ui data-tilt="10" className="relative h-[300px] bg-paper p-6 text-ink">
                <span aria-hidden className="glare" />
          <p className="text-[16px] font-semibold">Not counted</p>
          <ul className="mt-4 flex flex-col gap-4 text-[16px]">
            <li className="flex gap-3">
              <span
                aria-hidden
                className="mt-1 size-4 shrink-0 border-2 border-edge"
              />
              <span>
                5 unknown tokens
                <span className="block text-[14px] text-warn">
                  No reliable price at the time, so left out of totals.
                </span>
              </span>
            </li>
            <li className="flex gap-3">
              <span
                aria-hidden
                className="mt-1 size-4 shrink-0 border-2 border-edge"
              />
              <span>
                0.2 SOL from your own wallet
                <span className="block text-[14px] text-warn">
                  You signed this yourself, so it may not be income.
                </span>
              </span>
            </li>
          </ul>
        </div>
        <h3 className="mt-4 text-[18px] font-semibold">
          Spam and self-transfers set aside, with the reason
        </h3>
      </li>
      <li
        data-reveal="3"
        className="w-[82vw] max-w-[420px] shrink-0 snap-start md:w-auto md:max-w-none"
      >
        <div data-ui data-tilt="10" className="relative h-[300px] bg-paper p-6 text-ink">
                <span aria-hidden className="glare" />
          <p className="text-[16px] font-semibold">Then and now</p>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div className="bg-surface p-4">
              <p className="text-[14px] text-muted">When paid</p>
              <p className="display mt-2 text-[40px] tabular">
                {formatMoney(sample.total.usd, "usd")}
              </p>
            </div>
            <div className="bg-surface p-4">
              <p className="text-[14px] text-muted">Today</p>
              <p className="display mt-2 text-[40px] tabular">
                {formatMoney(sample.total.usdNow, "usd")}
              </p>
            </div>
          </div>
          <p className="mt-4 text-[14px] text-muted">
            Your income is what it was worth when it arrived. Today&apos;s value
            is shown beside it.
          </p>
        </div>
        <h3 className="mt-4 text-[18px] font-semibold">
          What it was worth, and what it&apos;s worth now
        </h3>
      </li>
    </ul>
  );
}
