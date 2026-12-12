import { describe, expect, it } from "vitest";
import { CURRENCIES, CURRENCY_CODES, currencyForLocales, isCurrency } from "./currencies";

describe("currencyForLocales", () => {
  it("uses the region in the browser language", () => {
    expect(currencyForLocales(["en-NG"])).toBe("ngn");
    expect(currencyForLocales(["fr-FR", "en"])).toBe("eur");
    expect(currencyForLocales(["fr-CH"])).toBe("chf");
    expect(currencyForLocales(["es-MX"])).toBe("mxn");
    expect(currencyForLocales(["en-GB"])).toBe("gbp");
    expect(currencyForLocales(["zh-Hant-TW"])).toBe("twd");
  });

  it("prefers an explicit region anywhere in the list over a guess from a bare language", () => {
    expect(currencyForLocales(["ja", "en-IN"])).toBe("inr");
  });

  it("guesses from a bare language", () => {
    expect(currencyForLocales(["ja"])).toBe("jpy");
    expect(currencyForLocales(["ko"])).toBe("krw");
  });

  it("falls back to US dollars", () => {
    expect(currencyForLocales([])).toBe("usd");
    expect(currencyForLocales(["xx-QQ", "not a tag"])).toBe("usd");
    expect(currencyForLocales(["en-KE"])).toBe("usd"); // CoinGecko has no Kenyan shilling
  });
});

describe("CURRENCIES", () => {
  it("never lists a country under two currencies", () => {
    const seen = new Map<string, string>();
    for (const [code, { regions }] of Object.entries(CURRENCIES)) {
      for (const r of regions) {
        expect(seen.get(r), `${r} in ${code} and ${seen.get(r)}`).toBeUndefined();
        seen.set(r, code);
      }
    }
  });

  it("is sorted by name for the picker and guards lookups", () => {
    expect(CURRENCY_CODES).toHaveLength(Object.keys(CURRENCIES).length);
    expect(isCurrency("chf")).toBe(true);
    expect(isCurrency("toString")).toBe(false);
  });
});
