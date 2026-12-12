/**
 * Every national currency CoinGecko can price USDC in (its supported_vs_currencies,
 * minus crypto, metals, the IMF's XDR and the retired Venezuelan VEF).
 * Each lists the countries (ISO 3166 region codes) that use it, for auto-detection.
 */
export const CURRENCIES = {
  usd: { name: "US dollar", regions: ["US", "EC", "SV", "PA", "PR", "TL", "ZW", "FM", "MH", "PW"] },
  eur: {
    name: "Euro",
    regions: ["AT", "BE", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES", "AD", "MC", "SM", "VA", "ME", "XK"],
  },
  gbp: { name: "British pound", regions: ["GB", "IM", "JE", "GG"] },
  ngn: { name: "Nigerian naira", regions: ["NG"] },
  inr: { name: "Indian rupee", regions: ["IN", "BT"] },
  jpy: { name: "Japanese yen", regions: ["JP"] },
  cny: { name: "Chinese yuan", regions: ["CN"] },
  krw: { name: "South Korean won", regions: ["KR"] },
  php: { name: "Philippine peso", regions: ["PH"] },
  idr: { name: "Indonesian rupiah", regions: ["ID"] },
  vnd: { name: "Vietnamese dong", regions: ["VN"] },
  thb: { name: "Thai baht", regions: ["TH"] },
  myr: { name: "Malaysian ringgit", regions: ["MY"] },
  sgd: { name: "Singapore dollar", regions: ["SG"] },
  hkd: { name: "Hong Kong dollar", regions: ["HK", "MO"] },
  twd: { name: "New Taiwan dollar", regions: ["TW"] },
  pkr: { name: "Pakistani rupee", regions: ["PK"] },
  bdt: { name: "Bangladeshi taka", regions: ["BD"] },
  lkr: { name: "Sri Lankan rupee", regions: ["LK"] },
  mmk: { name: "Myanmar kyat", regions: ["MM"] },
  aed: { name: "UAE dirham", regions: ["AE"] },
  sar: { name: "Saudi riyal", regions: ["SA"] },
  kwd: { name: "Kuwaiti dinar", regions: ["KW"] },
  bhd: { name: "Bahraini dinar", regions: ["BH"] },
  ils: { name: "Israeli shekel", regions: ["IL", "PS"] },
  try: { name: "Turkish lira", regions: ["TR"] },
  gel: { name: "Georgian lari", regions: ["GE"] },
  uah: { name: "Ukrainian hryvnia", regions: ["UA"] },
  rub: { name: "Russian ruble", regions: ["RU"] },
  pln: { name: "Polish złoty", regions: ["PL"] },
  czk: { name: "Czech koruna", regions: ["CZ"] },
  huf: { name: "Hungarian forint", regions: ["HU"] },
  chf: { name: "Swiss franc", regions: ["CH", "LI"] },
  sek: { name: "Swedish krona", regions: ["SE"] },
  nok: { name: "Norwegian krone", regions: ["NO", "SJ"] },
  dkk: { name: "Danish krone", regions: ["DK", "FO", "GL"] },
  zar: { name: "South African rand", regions: ["ZA", "LS", "NA"] },
  brl: { name: "Brazilian real", regions: ["BR"] },
  mxn: { name: "Mexican peso", regions: ["MX"] },
  ars: { name: "Argentine peso", regions: ["AR"] },
  clp: { name: "Chilean peso", regions: ["CL"] },
  cad: { name: "Canadian dollar", regions: ["CA"] },
  aud: { name: "Australian dollar", regions: ["AU", "KI", "NR", "TV"] },
  nzd: { name: "New Zealand dollar", regions: ["NZ", "CK", "NU"] },
  bmd: { name: "Bermudian dollar", regions: ["BM"] },
} as const satisfies Record<string, { name: string; regions: readonly string[] }>;

export type Currency = keyof typeof CURRENCIES;

export function isCurrency(v: string): v is Currency {
  return Object.hasOwn(CURRENCIES, v);
}

export function currencyName(c: Currency): string {
  return CURRENCIES[c].name;
}

/** Codes sorted by name, for pickers. */
export const CURRENCY_CODES = (Object.keys(CURRENCIES) as Currency[]).sort((a, b) =>
  CURRENCIES[a].name.localeCompare(CURRENCIES[b].name),
);

const BY_REGION = new Map<string, Currency>();
for (const [code, { regions }] of Object.entries(CURRENCIES)) {
  for (const r of regions) BY_REGION.set(r, code as Currency);
}

/** The region in a BCP 47 tag, e.g. "en-NG" -> "NG", "zh-Hant-TW" -> "TW". */
function regionOf(tag: string): string | null {
  try {
    return new Intl.Locale(tag).maximize().region ?? null;
  } catch {
    return null;
  }
}

/**
 * The visitor's likely currency from their browser languages (navigator.languages).
 * Explicit regions win over regions guessed from the language alone; falls back to USD.
 */
export function currencyForLocales(tags: readonly string[]): Currency {
  for (const tag of tags) {
    const explicit = tag.split(/[-_]/).find((part, i) => i > 0 && /^[A-Z]{2}$/i.test(part));
    const hit = explicit && BY_REGION.get(explicit.toUpperCase());
    if (hit) return hit;
  }
  for (const tag of tags) {
    const r = regionOf(tag);
    const hit = r && BY_REGION.get(r);
    if (hit) return hit;
  }
  return "usd";
}
