import * as React from "react";

import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-xl border border-wed-rose/50 bg-wed-cream/60 px-3 text-sm placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:border-accent disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-50 dark:focus-visible:ring-zinc-300 [.admin-scope_&]:rounded-md [.admin-scope_&]:border-admin-border [.admin-scope_&]:bg-admin-surface [.admin-scope_&]:text-zinc-800 [.admin-scope_&]:focus-visible:ring-admin-ring [.admin-scope_&]:focus-visible:border-admin-primary [.admin-scope_&]:dark:text-zinc-100",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export { Input };
