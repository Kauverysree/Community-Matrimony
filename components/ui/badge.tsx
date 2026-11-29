import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-wed-flamingo text-white [.admin-scope_&]:bg-admin-primary",
        secondary:
          "border-transparent bg-wed-blush text-wed-mulberry dark:text-zinc-200 [.admin-scope_&]:bg-admin-surface-2 [.admin-scope_&]:text-zinc-700",
        outline:
          "border-wed-rose/50 bg-transparent text-wed-mulberry dark:text-zinc-300 [.admin-scope_&]:border-admin-border [.admin-scope_&]:text-zinc-600",
        success:
          "border-transparent bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 [.admin-scope_&]:bg-pink-100 [.admin-scope_&]:text-pink-800 [.admin-scope_&]:dark:bg-pink-500/15 [.admin-scope_&]:dark:text-pink-300",
        warning:
          "border-transparent bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400 [.admin-scope_&]:bg-admin-primary-light [.admin-scope_&]:text-admin-primary-dark [.admin-scope_&]:dark:bg-admin-primary-light [.admin-scope_&]:dark:text-admin-primary",
        danger:
          "border-transparent bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400",
        info: "border-transparent bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400 [.admin-scope_&]:bg-rose-50 [.admin-scope_&]:text-rose-500 [.admin-scope_&]:dark:bg-rose-500/10 [.admin-scope_&]:dark:text-rose-300",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
