import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wed-pink/40 dark:focus-visible:ring-wed-pink/40 [.admin-scope_&]:focus-visible:ring-admin-ring",
  {
    variants: {
      variant: {
        default:
          "btn-brand-gradient font-semibold",
        outline:
          "rounded-full border border-wed-petal bg-white text-wed-mulberry hover:bg-wed-blush/60 dark:border-zinc-800 dark:bg-zinc-950 dark:text-wed-rose dark:hover:bg-zinc-800 [.admin-scope_&]:border-admin-border [.admin-scope_&]:bg-admin-surface [.admin-scope_&]:hover:bg-admin-primary-light [.admin-scope_&]:hover:text-admin-primary-dark",
        ghost:
          "rounded-full text-wed-mulberry hover:bg-wed-blush/60 dark:text-wed-rose dark:hover:bg-zinc-800 [.admin-scope_&]:hover:bg-admin-surface-2",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-9 px-4",
        lg: "h-11 px-8",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size, className }))} {...props} />
  ),
);
Button.displayName = "Button";

export { Button, buttonVariants };
