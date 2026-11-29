interface BackgroundShapesProps {
  /** "card" fits a compact container like a modal; "page" spreads shapes for a full viewport. */
  variant?: "card" | "page";
}

export function BackgroundShapes({ variant = "card" }: BackgroundShapesProps) {
  const isPage = variant === "page";

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-0 bg-gradient-to-br from-rose-600 via-rose-500 to-pink-400" />

      <svg
        className={`absolute -left-16 -top-24 text-rose-700/40 ${isPage ? "h-[560px] w-[560px]" : "h-[420px] w-[420px]"}`}
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M45,-58C58,-49,68,-34,72,-17C76,0,73,19,63,34C53,49,36,60,17,65C-2,70,-24,69,-41,58C-58,47,-70,26,-72,4C-74,-18,-66,-42,-50,-56C-34,-70,-11,-74,9,-72C29,-71,32,-67,45,-58Z" transform="translate(100 100)" />
      </svg>

      <svg
        className={`absolute -bottom-28 -right-20 text-pink-300/40 ${isPage ? "h-[500px] w-[500px]" : "h-[380px] w-[380px]"}`}
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M39,-51C50,-42,58,-28,62,-12C66,4,66,22,58,36C50,50,34,60,16,64C-2,68,-22,66,-38,56C-54,46,-66,28,-69,9C-72,-11,-66,-33,-52,-46C-38,-59,-16,-64,3,-66C22,-69,28,-60,39,-51Z" transform="translate(100 100)" />
      </svg>

      {isPage && (
        <svg
          className="absolute right-[8%] top-[10%] h-[260px] w-[260px] text-rose-400/30"
          viewBox="0 0 200 200"
          fill="currentColor"
        >
          <path d="M45,-58C58,-49,68,-34,72,-17C76,0,73,19,63,34C53,49,36,60,17,65C-2,70,-24,69,-41,58C-58,47,-70,26,-72,4C-74,-18,-66,-42,-50,-56C-34,-70,-11,-74,9,-72C29,-71,32,-67,45,-58Z" transform="translate(100 100)" />
        </svg>
      )}

      <div
        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/10 blur-2xl ${isPage ? "h-[480px] w-[480px]" : "h-[280px] w-[280px]"}`}
      />
    </div>
  );
}
