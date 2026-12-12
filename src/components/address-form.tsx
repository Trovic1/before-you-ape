"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isSolanaAddress } from "@/lib/address";

export function AddressForm({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const address = value.trim();
        if (!isSolanaAddress(address)) {
          setError("That doesn't look like a Solana wallet address. It should be 32 to 44 letters and numbers.");
          return;
        }
        setError(null);
        router.push(`/w/${address}`);
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="address" className="sr-only">
          Solana wallet address
        </label>
        <input
          id="address"
          name="address"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="Paste a Solana wallet address"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "address-error" : undefined}
          className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-4 py-3 font-mono text-sm placeholder:font-sans placeholder:text-muted focus:border-foreground focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-background hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Make my payslip
        </button>
      </div>
      {error && (
        <p id="address-error" role="alert" className="text-sm text-avoid">
          {error}
        </p>
      )}
    </form>
  );
}
