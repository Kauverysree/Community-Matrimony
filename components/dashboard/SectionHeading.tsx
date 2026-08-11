export function SectionHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-3 flex items-baseline gap-3">
      <h2 className="shrink-0 text-base font-semibold text-wed-mulberry">{title}</h2>
      {subtitle && <p className="truncate text-xs text-zinc-500">{subtitle}</p>}
      <div className="h-px flex-1 bg-wed-rose/20" />
    </div>
  );
}
