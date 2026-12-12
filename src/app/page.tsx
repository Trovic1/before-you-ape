import { AddressForm } from "@/components/address-form";
import { SiteHeader, SiteFooter } from "@/components/chrome";

const steps = [
  { title: "Finds your payments", body: "Every token or SOL someone sent you in the last 6 months. Swaps and spam are left out." },
  { title: "Values them when they arrived", body: "The price at the hour you were paid, in dollars and your own currency." },
  { title: "Proves it", body: "Download a payslip and get a link anyone can use to check it against the blockchain." },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-16 pt-10 sm:pt-20">
        <p className="text-sm font-medium text-accent">For people paid in crypto</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance sm:text-5xl">
          Turn your wallet into a payslip.
        </h1>
        <p className="mt-4 text-lg text-muted text-pretty">
          Bounties, grants and freelance work paid on Solana, valued on the day you got them and ready to show a
          landlord, a bank or a visa office.
        </p>

        <div className="mt-8">
          <AddressForm />
          <p className="mt-3 text-xs text-muted">Read-only. We never ask you to sign anything to see your statement.</p>
        </div>

        <ol className="mt-14 grid gap-6 sm:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="border-t border-border pt-4">
              <span className="font-mono text-xs text-muted">0{i + 1}</span>
              <h2 className="mt-1 font-semibold">{s.title}</h2>
              <p className="mt-1 text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>
      </main>
      <SiteFooter />
    </div>
  );
}
