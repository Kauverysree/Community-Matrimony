import * as React from "react";

import { cn } from "@/lib/utils";

export type SwitchProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">;

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(({ className, checked, ...props }, ref) => (
  <label className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center">
    <input ref={ref} type="checkbox" checked={checked} className="peer sr-only" {...props} />
    <span
      className={cn(
        "absolute inset-0 rounded-full bg-admin-surface-2 border border-admin-border transition-colors peer-checked:bg-admin-primary peer-checked:border-admin-primary",
        className,
      )}
    />
    <span className="relative z-10 h-4.5 w-4.5 translate-x-1 rounded-full bg-white shadow transition-transform peer-checked:translate-x-6" />
  </label>
));
Switch.displayName = "Switch";
