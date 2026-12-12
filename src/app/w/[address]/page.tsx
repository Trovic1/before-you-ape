import { Suspense } from "react";
import type { Metadata } from "next";
import { isSolanaAddress } from "@/lib/address";
import { AddressForm } from "@/components/address-form";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { StatementView } from "@/components/statement-view";

export const metadata: Metadata = { title: "Your payslip · Earned" };

async function Statement({ params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;
  if (!isSolanaAddress(address)) {
    return (
      <div className="flex flex-col gap-4">
        <p role="alert" className="text-avoid">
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
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-6">
        <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
          <Statement params={params} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
