"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isSolanaAddress } from "@/lib/address";

/** Paste a wallet, go to its payslip. `tone="blue"` for the blue hero field. */
export function AddressForm({ initial = "", tone = "paper", id = "address" }: { initial?: string; tone?: "blue" | "paper"; id?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const onBlue = tone === "blue";

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const address = value.trim();
        if (!isSolanaAddress(address)) {
          setError("That isn't a Solana wallet address. It should be 32 to 44 letters and numbers.");
          return;
        }
        setError(null);
        router.push(`/w/${address}`);
      }}
    >
      <label htmlFor={id} className={`text-[15px] ${onBlue ? "text-white" : "text-ink"}`}>
        Your Solana wallet address
      </label>
      <div className="flex flex-col sm:flex-row">
        <input
          id={id}
          name="address"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Paste the address you get paid to"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="min-w-0 flex-1 bg-paper px-4 py-4 text-[16px] text-ink placeholder:text-muted focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink"
        />
        <button
          type="submit"
          data-magnetic="0.15"
          className={`px-6 py-4 text-[16px] font-semibold transition-[transform,background-color] duration-150 active:scale-[0.98] ${onBlue ? "bg-ink text-white hover:bg-navy" : "bg-blue text-white hover:bg-navy"}`}
        >
          Make my payslip
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className={`text-[15px] font-medium ${onBlue ? "text-white" : "text-red"}`}>
          {error}
        </p>
      )}
    </form>
  );
}
