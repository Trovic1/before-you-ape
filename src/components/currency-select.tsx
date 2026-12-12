"use client";

import { CURRENCIES, CURRENCY_CODES, type Currency } from "@/lib/currencies";

export function CurrencySelect({
  value,
  onChange,
  label = "Show in",
  tone = "paper",
  className = "",
}: {
  value: Currency;
  onChange: (c: string) => void;
  label?: string;
  tone?: "paper" | "blue";
  className?: string;
}) {
  return (
    <label className={`flex items-center gap-2 text-[14px] ${tone === "blue" ? "text-white" : "text-muted"} ${className}`}>
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 max-w-[15rem] rounded-md border border-edge bg-paper px-2 text-[15px] text-ink focus-visible:outline-blue"
      >
        {CURRENCY_CODES.map((code) => (
          <option key={code} value={code}>
            {CURRENCIES[code].name} ({code.toUpperCase()})
          </option>
        ))}
      </select>
    </label>
  );
}
