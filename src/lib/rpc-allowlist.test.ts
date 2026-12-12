import { describe, expect, it } from "vitest";
import { checkRpcRequest } from "./rpc-allowlist";

describe("checkRpcRequest", () => {
  it("allows read methods", () => {
    const r = checkRpcRequest({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: ["sig"] });
    expect(r.ok).toBe(true);
  });

  it("rejects methods outside the list", () => {
    expect(checkRpcRequest({ jsonrpc: "2.0", id: 1, method: "getProgramAccounts", params: [] })).toEqual({
      ok: false,
      error: "Method getProgramAccounts is not allowed",
    });
  });

  it("rejects batches and junk", () => {
    expect(checkRpcRequest([{ jsonrpc: "2.0", id: 1, method: "getTransaction" }]).ok).toBe(false);
    expect(checkRpcRequest(null).ok).toBe(false);
    expect(checkRpcRequest({ jsonrpc: "1.0", id: 1, method: "getTransaction" }).ok).toBe(false);
    expect(checkRpcRequest({ jsonrpc: "2.0", method: "getTransaction" }).ok).toBe(false);
  });

  it("drops extra fields", () => {
    const r = checkRpcRequest({ jsonrpc: "2.0", id: "a", method: "getBalance", params: ["x"], extra: 1 });
    expect(r).toEqual({ ok: true, req: { jsonrpc: "2.0", id: "a", method: "getBalance", params: ["x"] } });
  });
});
