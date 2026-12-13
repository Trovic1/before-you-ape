/**
 * "Unverified" marking for a payslip that has not been stamped by its wallet.
 * Anyone can preview any address, so an unstamped payslip must never pass as
 * proof: on screen a repeating diagonal mark covers the whole statement (so a
 * screenshot of any part carries it), and in print a large mark sits on every page.
 */
const TILE = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="260">` +
    `<text x="210" y="140" text-anchor="middle" transform="rotate(-24 210 130)" ` +
    `font-family="Helvetica, Arial, sans-serif" font-size="22" font-weight="700" letter-spacing="2" fill="#ff3b1f" fill-opacity="0.16">` +
    `UNVERIFIED · NOT STAMPED</text></svg>`,
);

/** Covers its positioned parent on screen. Hidden in print (PrintWatermark handles paper). */
export function ScreenWatermark() {
  return (
    <div
      aria-hidden="true"
      data-testid="unverified-watermark"
      className="pointer-events-none absolute inset-0 z-20 select-none print:hidden"
      style={{ backgroundImage: `url("data:image/svg+xml,${TILE}")`, backgroundRepeat: "repeat" }}
    />
  );
}

/** A large diagonal mark, fixed so the browser repeats it on every printed page. */
export function PrintWatermark() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 hidden items-center justify-center print:flex"
    >
      <p
        className="-rotate-[28deg] whitespace-nowrap text-center font-bold leading-none tracking-[0.06em] text-red/20"
        style={{ fontSize: "64pt", printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
      >
        UNVERIFIED
        <span className="mt-3 block text-[18pt] tracking-[0.12em]">NOT STAMPED BY THIS WALLET</span>
      </p>
    </div>
  );
}
