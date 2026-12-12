import { describe, expect, it } from "vitest";
import { formatAmount, formatMoney, formatMonth, formatTime, shortAddress } from "./format";

describe("format", () => {
  it("formats money in the chosen currency", () => {
    expect(formatMoney(127.87, "usd")).toBe("$127.87");
    expect(formatMoney(171913.39, "ngn")).toBe("₦171,913");
    expect(formatMoney(null, "usd")).toBe("No price");
  });

  it("formats token amounts readably", () => {
    expect(formatAmount(10_000_000)).toBe("10,000,000");
    expect(formatAmount(1.23456789)).toBe("1.2346");
    expect(formatAmount(0.000123456)).toBe("0.0001235");
  });

  it("formats times and months in UTC", () => {
    expect(formatTime(1793536200)).toBe("1 Nov 2026, 12:30 UTC");
    expect(formatMonth("2026-11")).toBe("November 2026");
  });

  it("shortens addresses", () => {
    expect(shortAddress("GG1F51rf5Hw2nVcNyBiyxREGRMx59NBbxeeAYafQeJcv")).toBe("GG1F…eJcv");
    expect(shortAddress(null)).toBe("Unknown");
  });
});
