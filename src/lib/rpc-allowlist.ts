/** JSON-RPC methods the browser may send through /api/rpc. Reads, plus sending a signed transaction. */
export const ALLOWED_RPC_METHODS = new Set([
  "getSignaturesForAddress",
  "getTransaction",
  "getTokenAccountsByOwner",
  "getLatestBlockhash",
  "getSignatureStatuses",
  "getBlockHeight",
  "getBalance",
  "getAccountInfo",
  "sendTransaction",
  "simulateTransaction",
]);

export type RpcRequest = { jsonrpc: "2.0"; id: string | number; method: string; params?: unknown[] };

/** A single JSON-RPC request with an allowed method, or an error message. */
export function checkRpcRequest(body: unknown): { ok: true; req: RpcRequest } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Send one JSON-RPC request" };
  const b = body as Record<string, unknown>;
  if (b.jsonrpc !== "2.0" || typeof b.method !== "string") return { ok: false, error: "Not a JSON-RPC 2.0 request" };
  if (!ALLOWED_RPC_METHODS.has(b.method)) return { ok: false, error: `Method ${b.method} is not allowed` };
  if (b.params !== undefined && !Array.isArray(b.params)) return { ok: false, error: "params must be an array" };
  if (typeof b.id !== "string" && typeof b.id !== "number") return { ok: false, error: "id is required" };
  return { ok: true, req: { jsonrpc: "2.0", id: b.id, method: b.method, params: b.params as unknown[] | undefined } };
}
