function CornerOrnament({ className, color, accentColor }: { className?: string; color: string; accentColor: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      width={36}
      height={36}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4 44 C4 20, 20 4, 44 4"
        stroke={color}
        strokeWidth="1.5"
      />
      <path
        d="M4 44 C4 26, 26 4, 44 4"
        stroke={color}
        strokeWidth="1"
        opacity="0.5"
      />
      <path
        d="M10 30 C10 18, 18 10, 30 10"
        stroke={accentColor}
        strokeWidth="1.25"
      />
      <circle cx="30" cy="10" r="2.5" fill={accentColor} />
      <circle cx="4" cy="44" r="2.5" fill={color} />
      <circle cx="17" cy="20" r="1.5" fill={color} />
    </svg>
  );
}

interface TraditionalFrameProps {
  children: React.ReactNode;
  /** Defaults to the original hand-picked color so the existing
   * /admin/horoscope-generator consumer renders identically unchanged. */
  borderColor?: string;
  accentColor?: string;
}

export function TraditionalFrame({ children, borderColor = "#a85862", accentColor = "#c2707a" }: TraditionalFrameProps) {
  return (
    <div className="relative rounded-[26px] border-[3px] p-1.5 print:rounded-lg" style={{ borderColor }}>
      <div className="rounded-[20px] border p-3 sm:p-5 print:rounded-md print:p-2" style={{ borderColor: `${borderColor}99` }}>
        {children}
      </div>

      <CornerOrnament className="absolute -left-0.5 -top-0.5" color={borderColor} accentColor={accentColor} />
      <CornerOrnament className="absolute -right-0.5 -top-0.5 -scale-x-100" color={borderColor} accentColor={accentColor} />
      <CornerOrnament className="absolute -bottom-0.5 -left-0.5 -scale-y-100" color={borderColor} accentColor={accentColor} />
      <CornerOrnament className="absolute -bottom-0.5 -right-0.5 -scale-x-100 -scale-y-100" color={borderColor} accentColor={accentColor} />
    </div>
  );
}
