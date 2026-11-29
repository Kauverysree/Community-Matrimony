import { cn } from "@/lib/utils";

const GRADIENTS = [
  "from-wed-flamingo to-wed-gold [.admin-scope_&]:from-admin-primary [.admin-scope_&]:to-admin-gold",
  "from-wed-rose to-wed-raspberry [.admin-scope_&]:from-rose-300 [.admin-scope_&]:to-admin-primary",
  "from-wed-gold to-wed-peony [.admin-scope_&]:from-admin-gold [.admin-scope_&]:to-rose-300",
  "from-wed-magenta to-wed-flamingo [.admin-scope_&]:from-admin-primary-dark [.admin-scope_&]:to-admin-primary",
];

function gradientFor(seed: string) {
  const code = seed.split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return GRADIENTS[code % GRADIENTS.length];
}

export function Avatar({
  src,
  alt,
  fallback,
  size = 40,
  className,
}: {
  /** A real uploaded photo URL (profile_picture_url / selfie_url). Falls back to initials when absent. */
  src?: string | null;
  alt: string;
  fallback?: string;
  size?: number;
  className?: string;
}) {
  const initials = (fallback ?? alt.trim().slice(0, 2)).toUpperCase();

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        className={cn("inline-block shrink-0 rounded-full object-cover", className)}
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br font-semibold text-white",
        gradientFor(alt || "?"),
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }}
    >
      {initials}
    </span>
  );
}
