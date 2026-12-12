import { z } from "zod";
import { isSolanaAddress } from "@/lib/address";
import { isCurrency } from "@/lib/valuation";
import { valueWalletPayments } from "@/server/value";

const PaymentSchema = z.object({
  id: z.string().max(200),
  signature: z.string().min(32).max(100),
  blockTime: z.number().int().positive(),
  mint: z.string().refine(isSolanaAddress),
  amountRaw: z.string().regex(/^\d{1,40}$/),
  decimals: z.number().int().min(0).max(30),
  amount: z.number().nonnegative().finite(),
  from: z.string().nullable(),
  kind: z.enum(["transfer", "claim"]),
});

const BodySchema = z.object({
  currency: z.string().refine(isCurrency, "Unsupported currency"),
  payments: z.array(PaymentSchema).max(2000),
});

/** POST /api/value: price a wallet's payments at the hour each arrived. */
export async function POST(req: Request) {
  const body = BodySchema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request", issues: body.error.issues.slice(0, 5) }, { status: 400 });
  }
  try {
    const result = await valueWalletPayments(body.data.payments, body.data.currency as never);
    return Response.json(result);
  } catch (e) {
    console.error("value failed:", e instanceof Error ? e.message : "unknown error");
    return Response.json(
      { error: "Prices are unavailable right now. CoinGecko may be busy; try again in a minute." },
      { status: 502 },
    );
  }
}
