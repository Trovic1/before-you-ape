"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { Currency } from "@/lib/currencies";
import { SAMPLE_LINES_NGN, SAMPLE_PAYMENTS } from "@/lib/sample";
import type { ValuedPayment } from "@/lib/valuation";
import { useCurrency } from "./use-currency";

type Sample = {
  currency: Currency;
  setCurrency: (c: string) => void;
  /** Lines valued in `currency`, or the naira lines while they load. */
  lines: ValuedPayment[];
  linesCurrency: Currency;
  loading: boolean;
};

const Ctx = createContext<Sample | null>(null);

/** The home page's example payslip, priced live by CoinGecko in the visitor's currency. */
export function SampleProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrency] = useCurrency("ngn");
  const [valued, setValued] = useState<{ currency: Currency; lines: ValuedPayment[] }>({
    currency: "ngn",
    lines: SAMPLE_LINES_NGN,
  });

  useEffect(() => {
    if (valued.currency === currency) return;
    let cancelled = false;
    fetch("/api/value", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currency, payments: SAMPLE_PAYMENTS }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (!cancelled && b?.lines) setValued({ currency, lines: b.lines as ValuedPayment[] });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [currency, valued.currency]);

  return (
    <Ctx.Provider
      value={{
        currency,
        setCurrency,
        lines: valued.lines,
        linesCurrency: valued.currency,
        loading: valued.currency !== currency,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useSample(): Sample {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSample outside SampleProvider");
  return s;
}
