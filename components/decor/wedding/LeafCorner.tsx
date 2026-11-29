import { cn } from "@/lib/utils";

type Position = "bl" | "br";

const POSITION_CLASSES: Record<Position, string> = {
  bl: "bottom-0 left-0",
  br: "bottom-0 right-0 -scale-x-100",
};

/** One leaf: a soft almond shape with a central rib, drawn at the origin pointing right. */
function Leaf({ x, y, angle, size = 1 }: { x: number; y: number; angle: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <path d="M0 0 C 16 -24, 52 -24, 68 0 C 52 24, 16 24, 0 0 Z" className="fill-wed-rose/40" />
      <path d="M0 0 C 16 -24, 52 -24, 68 0" className="fill-none stroke-wed-peony/30" strokeWidth="1.5" />
      <path d="M4 0 L 62 0" className="stroke-wed-peony/35" strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}

/**
 * Decorative pink leaf sprig for page corners - pale enough to sit behind
 * cards and nav without competing with content. Mirrored for the right side.
 */
export function LeafCorner({ position, className }: { position: Position; className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute w-56", POSITION_CLASSES[position], className)}
    >
      <svg viewBox="0 0 240 240" className="h-auto w-full">
        {/* stem */}
        <path
          d="M18 236 C 40 190, 62 150, 104 112 C 130 88, 160 70, 196 58"
          className="fill-none stroke-wed-peony/40"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <Leaf x={30} y={214} angle={-70} size={0.8} />
        <Leaf x={44} y={196} angle={20} size={0.9} />
        <Leaf x={62} y={158} angle={-60} />
        <Leaf x={82} y={140} angle={30} />
        <Leaf x={106} y={110} angle={-52} size={1.05} />
        <Leaf x={128} y={98} angle={35} size={0.95} />
        <Leaf x={156} y={74} angle={-45} size={0.9} />
        <Leaf x={176} y={66} angle={40} size={0.8} />
        {/* a couple of loose petals for softness */}
        <ellipse cx="196" cy="120" rx="9" ry="14" transform="rotate(-25 196 120)" className="fill-wed-petal" />
        <ellipse cx="150" cy="176" rx="7" ry="11" transform="rotate(30 150 176)" className="fill-wed-petal" />
      </svg>
    </div>
  );
}
