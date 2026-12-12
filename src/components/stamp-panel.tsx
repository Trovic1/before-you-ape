"use client";

import { Connection, PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { WalletProvider, useWallet } from "@solana/wallet-adapter-react";
import { WalletReadyState, type WalletAdapter } from "@solana/wallet-adapter-base";
import { useState } from "react";
import { MEMO_PROGRAM_ID } from "@/lib/anchor";
import { shortAddress, solscanTx } from "@/lib/format";

/** Wallet Standard autodetects installed wallets (Phantom, Solflare, Backpack...); no adapters bundled. */
export function Wallets({ children }: { children: React.ReactNode }) {
  return (
    <WalletProvider wallets={[]} autoConnect={false}>
      {children}
    </WalletProvider>
  );
}

function rpc() {
  return new Connection(`${location.origin}/api/rpc`, { commitment: "confirmed", disableRetryOnRateLimit: true });
}

/** Polls until the signature is confirmed (the RPC relay has no websockets). */
async function waitForConfirmation(conn: Connection, sig: string, timeoutMs = 90_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { value } = await conn.getSignatureStatuses([sig]);
    const s = value[0];
    if (s?.err) throw new Error("The stamp transaction failed on Solana.");
    if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return;
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Solana hasn't confirmed the stamp yet. Check your wallet's activity, then reload.");
}

async function sendMemo(adapter: WalletAdapter, memo: string): Promise<string> {
  if (!adapter.publicKey) throw new Error("Wallet not connected");
  const conn = rpc();
  const tx = new Transaction().add(
    new TransactionInstruction({
      programId: new PublicKey(MEMO_PROGRAM_ID),
      keys: [{ pubkey: adapter.publicKey, isSigner: true, isWritable: false }],
      data: new TextEncoder().encode(memo) as Buffer,
    }),
  );
  const sig = await adapter.sendTransaction(tx, conn);
  await waitForConfirmation(conn, sig);
  return sig;
}

type Step =
  | { kind: "idle" }
  | { kind: "choose" }
  | { kind: "working"; message: string }
  | { kind: "error"; message: string };

/**
 * "Stamp on Solana": the owner signs one memo transaction holding the payslip's
 * fingerprint. Only the wallet the payslip is for can stamp it.
 */
export function StampButton({
  owner,
  memo,
  disabled,
  onStamped,
}: {
  owner: string;
  memo: string | null;
  disabled?: boolean;
  onStamped: (signature: string) => void;
}) {
  const { wallets } = useWallet();
  const [step, setStep] = useState<Step>({ kind: "idle" });
  const installed = wallets.filter(
    (w) => w.readyState === WalletReadyState.Installed || w.readyState === WalletReadyState.Loadable,
  );

  async function stampWith(adapter: WalletAdapter) {
    if (!memo) return;
    try {
      setStep({ kind: "working", message: `Connecting ${adapter.name}…` });
      if (!adapter.connected) await adapter.connect();
      const key = adapter.publicKey?.toBase58();
      if (key !== owner) {
        setStep({
          kind: "error",
          message: `That wallet is ${shortAddress(key ?? null)}. Only the wallet this payslip is for (${shortAddress(owner)}) can stamp it. Switch accounts in ${adapter.name} and try again.`,
        });
        await adapter.disconnect().catch(() => {});
        return;
      }
      setStep({ kind: "working", message: "Approve the stamp in your wallet. It moves no money; the fee is about $0.001." });
      const sig = await sendMemo(adapter, memo);
      setStep({ kind: "idle" });
      onStamped(sig);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setStep({
        kind: "error",
        message: /reject|declin|cancel/i.test(msg)
          ? "You cancelled in your wallet. Nothing was sent."
          : /insufficient|0x1\b|debit/i.test(msg)
            ? "This wallet needs a little SOL (about 0.00001) to pay the network fee."
            : msg,
      });
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setStep(step.kind === "choose" ? { kind: "idle" } : { kind: "choose" })}
        disabled={disabled || !memo || step.kind === "working"}
        aria-expanded={step.kind === "choose"}
        className="h-10 rounded-md bg-red px-4 text-[15px] font-semibold text-ink transition-[transform,opacity] hover:opacity-90 active:scale-[0.97] disabled:bg-edge disabled:text-muted"
      >
        Stamp on Solana
      </button>
      {step.kind !== "idle" && (
        <div
          role={step.kind === "error" ? "alert" : "dialog"}
          aria-label="Stamp on Solana"
          className="absolute right-0 top-12 z-20 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-edge bg-paper p-4 text-[15px] shadow-[0_12px_32px_rgba(10,10,10,0.14)]"
        >
          {step.kind === "choose" && (
            <>
              <p className="font-semibold">Sign with the wallet that was paid</p>
              <p className="mt-1 text-[14px] text-muted">
                It writes this payslip&apos;s fingerprint on Solana, so anyone can check it wasn&apos;t edited.
              </p>
              {installed.length > 0 ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {installed.map((w) => (
                    <li key={w.adapter.name}>
                      <button
                        onClick={() => stampWith(w.adapter)}
                        className="flex h-11 w-full items-center gap-3 rounded-md bg-surface px-3 font-medium hover:bg-edge"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={w.adapter.icon} alt="" width={22} height={22} className="size-[22px]" />
                        {w.adapter.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[14px]">
                  No Solana wallet found in this browser. Install one such as Phantom, Solflare or Backpack, or open
                  this page in your wallet app&apos;s browser.
                </p>
              )}
            </>
          )}
          {step.kind === "working" && <p aria-live="polite">{step.message}</p>}
          {step.kind === "error" && (
            <>
              <p className="text-red">{step.message}</p>
              <button onClick={() => setStep({ kind: "choose" })} className="mt-3 text-[14px] font-semibold underline">
                Try again
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function StampLink({ signature }: { signature: string }) {
  return (
    <a href={solscanTx(signature)} target="_blank" rel="noopener" className="underline underline-offset-2">
      {shortAddress(signature)}
    </a>
  );
}
