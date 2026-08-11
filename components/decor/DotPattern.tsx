interface DotPatternProps {
  className?: string;
}

export function DotPattern({ className }: DotPatternProps) {
  const dots = Array.from({ length: 30 });

  return (
    <div className={`grid grid-cols-6 gap-2 ${className ?? ""}`} aria-hidden="true">
      {dots.map((_, index) => (
        <span key={index} className="h-1 w-1 rounded-full bg-white/40" />
      ))}
    </div>
  );
}
