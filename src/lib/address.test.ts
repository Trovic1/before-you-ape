import { describe, expect, it } from "vitest";
import { isSolanaAddress } from "./address";

describe("isSolanaAddress", () => {
  it("accepts real mint addresses", () => {
    expect(isSolanaAddress("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN")).toBe(true);
    expect(isSolanaAddress("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263")).toBe(true);
    expect(isSolanaAddress("So11111111111111111111111111111111111111112")).toBe(true);
  });

  it("trims surrounding whitespace", () => {
    expect(isSolanaAddress("  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN \n")).toBe(true);
  });

  it("rejects junk", () => {
    expect(isSolanaAddress("")).toBe(false);
    expect(isSolanaAddress("hello")).toBe(false);
    expect(isSolanaAddress("0x6B175474E89094C44Da98b954EedeAC495271d0F")).toBe(false);
    // contains 0, O, I, l which are not base58
    expect(isSolanaAddress("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDv0O")).toBe(false);
  });
});
