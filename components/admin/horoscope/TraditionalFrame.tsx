function CornerOrnament({ className }: { className?: string }) {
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
        stroke="#c9a15e"
        strokeWidth="1.5"
      />
      <path
        d="M4 44 C4 26, 26 4, 44 4"
        stroke="#c9a15e"
        strokeWidth="1"
        opacity="0.5"
      />
      <path
        d="M10 30 C10 18, 18 10, 30 10"
        stroke="#c2707a"
        strokeWidth="1.25"
      />
      <circle cx="30" cy="10" r="2.5" fill="#c2707a" />
      <circle cx="4" cy="44" r="2.5" fill="#c9a15e" />
      <circle cx="17" cy="20" r="1.5" fill="#c9a15e" />
    </svg>
  );
}

export function TraditionalFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative rounded-[26px] border-[3px] border-[#c9a15e] p-1.5 print:rounded-lg">
      <div className="rounded-[20px] border border-[#c9a15e]/60 p-3 sm:p-5 print:rounded-md print:p-2">
        {children}
      </div>

      <CornerOrnament className="absolute -left-0.5 -top-0.5" />
      <CornerOrnament className="absolute -right-0.5 -top-0.5 -scale-x-100" />
      <CornerOrnament className="absolute -bottom-0.5 -left-0.5 -scale-y-100" />
      <CornerOrnament className="absolute -bottom-0.5 -right-0.5 -scale-x-100 -scale-y-100" />
    </div>
  );
}
