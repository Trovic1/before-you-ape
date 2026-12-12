import { checkRpcRequest } from "@/lib/rpc-allowlist";

const MAX_BODY_BYTES = 16_000;

/**
 * POST /api/rpc: forwards one allowed JSON-RPC request to SOLANA_RPC_URL, so the
 * RPC key stays on the server and browsers aren't blocked by public RPC rules.
 */
export async function POST(req: Request) {
  const upstream = process.env.SOLANA_RPC_URL;
  if (!upstream) return Response.json({ error: "SOLANA_RPC_URL is not set" }, { status: 500 });

  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return Response.json({ error: "Request too large" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const check = checkRpcRequest(body);
  if (!check.ok) return Response.json({ error: check.error }, { status: 400 });

  try {
    const res = await fetch(upstream, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(check.req),
    });
    const headers = new Headers({ "content-type": "application/json" });
    const retryAfter = res.headers.get("retry-after");
    if (retryAfter) headers.set("retry-after", retryAfter);
    return new Response(await res.text(), { status: res.status, headers });
  } catch {
    // Never echo the upstream URL: it holds the RPC key.
    return Response.json({ error: "Solana RPC is unreachable" }, { status: 502 });
  }
}
