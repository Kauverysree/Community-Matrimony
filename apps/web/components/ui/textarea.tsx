import * as React from "react";

import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-24 w-full rounded-xl border border-wed-petal bg-white px-3 py-2 text-sm text-zinc-800 placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wed-pink/25 focus-visible:border-wed-pink disabled:cursor-not-allowed disabled:opacity-50 [.admin-scope_&]:border-admin-border [.admin-scope_&]:bg-admin-surface [.admin-scope_&]:focus-visible:ring-admin-ring",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
