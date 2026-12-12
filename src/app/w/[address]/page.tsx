import { Suspense } from "react";
import type { Metadata } from "next";
import { isSolanaAddress } from "@/lib/address";
import { AddressForm } from "@/components/address-form";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { StatementView } from "@/components/statement-view";

export const metadata: Metadata = { title: "Your payslip · Paystub" };

async function Statement({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!isSolanaAddress(address)) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="display text-[44px] leading-none">Check the address</h1>
        <p role="alert" className="text-[16px] text-red">
          That doesn&apos;t look like a Solana wallet address.
        </p>
        <AddressForm initial={address} />
      </div>
    );
  }
  return <StatementView key={address} address={address} />;
}

export default function Page({ params }: PageProps<"/w/[address]">) {
  return (
    <div className="flex flex-1 flex-col bg-frame print:bg-white">
      <div className="bg-frame">
        <SiteHeader action="New payslip" />
      </div>
      <main className="mx-auto w-full max-w-[1088px] flex-1 px-[var(--margin)] pb-24 pt-8 sm:pt-12 print:max-w-none print:p-0">
        <Suspense fallback={<p className="text-[15px] text-muted">Loading…</p>}>
          <Statement params={params} />
        </Suspense>
      </main>
      <SiteFooter compact />
    </div>
  );
}
