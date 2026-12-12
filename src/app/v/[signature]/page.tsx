import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/chrome";
import { VerifyView } from "@/components/verify-view";

export const metadata: Metadata = { title: "Check a payslip · Paystub" };

const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

async function Verify({
  params,
  searchParams,
}: {
  params: Promise<{ signature: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ signature }, query] = await Promise.all([params, searchParams]);
  if (!SIGNATURE.test(signature)) {
    return (
      <div>
        <h1 className="display text-[32px] leading-none">Check a payslip</h1>
        <p role="alert" className="mt-4 text-[16px] text-red">
          This link is broken: it doesn&apos;t contain a Solana transaction. Ask for the link printed on the payslip.
        </p>
      </div>
    );
  }
  const l = typeof query.l === "string" ? query.l : null;
  return <VerifyView key={signature} signature={signature} lineKeys={l} />;
}

export default function Page({ params, searchParams }: PageProps<"/v/[signature]">) {
  return (
    <div className="flex flex-1 flex-col bg-frame">
      <SiteHeader action="Make your own" />
      <main className="mx-auto w-full max-w-[1088px] flex-1 px-[var(--margin)] pb-24 pt-8 sm:pt-12">
        <Suspense fallback={<p className="text-[15px] text-muted">Loading…</p>}>
          <Verify params={params} searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter compact />
    </div>
  );
}
