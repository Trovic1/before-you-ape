/** The rubber stamp: red ink, double ring, a little rotated. */
export function Stamp({
  top = "Verified on",
  main = "Solana",
  bottom,
  className = "",
  animate = true,
}: {
  top?: string;
  main?: string;
  bottom?: string;
  className?: string;
  animate?: boolean;
}) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none grid size-36 place-items-center rounded-full border-[5px] border-red p-1 text-red sm:size-40 ${animate ? "stamp-in" : "-rotate-[8deg]"} ${className}`}
    >
      <div className="grid size-full place-items-center rounded-full border-2 border-red text-center leading-none">
        <div>
          <div className="text-[13px] font-semibold uppercase">{top}</div>
          <div className="display mt-1 text-[38px] uppercase">{main}</div>
          {bottom && <div className="mt-1 text-[11px] font-semibold tabular">{bottom}</div>}
        </div>
      </div>
    </div>
  );
}
