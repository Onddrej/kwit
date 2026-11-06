import { useId } from "react";

export type LogoAnim = "static" | "load" | "split" | "float" | "hover" | "flip" | "splash" | "settled" | "settled-once";

/**
 * Logo Kwit: minca rozdelená uhlopriečkou na dve polovice.
 * tone: white = biela minca (na zelenom), green = zelená minca (na svetlom), current = farba textu.
 * tile: minca na zelenom zaoblenom štvorci (ikona appky).
 */
export function LogoMark({
  size = 40,
  anim = "static",
  tone = "white",
  tile = false,
  className = "",
}: {
  size?: number;
  anim?: LogoAnim;
  tone?: "white" | "green" | "current";
  tile?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const coin = (
    <>
      <defs>
        <clipPath id={`c${id}`}>
          <circle cx="256" cy="256" r="145" />
        </clipPath>
      </defs>
      {anim === "settled" || anim === "settled-once" ? <circle className="lg-ring" cx="256" cy="256" r="150" fill="none" strokeWidth="10" /> : null}
      <g className="lg-l">
        <g clipPath={`url(#c${id})`}>
          <polygon className="lg-w" points="404,-92 108,604 -100,604 -100,-92" />
        </g>
      </g>
      <g className="lg-r">
        <g clipPath={`url(#c${id})`}>
          <polygon className="lg-w" points="404,-92 108,604 700,604 700,-92" />
        </g>
      </g>
      {anim === "settled" || anim === "settled-once" ? (
        <path className="lg-chk" d="M196 262l46 46 78-92" fill="none" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
      ) : null}
    </>
  );
  return (
    <svg
      className={`lg lg-${anim} lg-${tone}${tile ? " lg-tile" : ""} ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden="true"
    >
      {tile ? <rect width="512" height="512" rx="148" fill="#1b8f67" /> : null}
      {coin}
    </svg>
  );
}
