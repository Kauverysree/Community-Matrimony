import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export type CheckboxProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">;

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(({ className, checked, ...props }, ref) => (
  <span className="relative inline-flex h-4.5 w-4.5 shrink-0">
    <input ref={ref} type="checkbox" checked={checked} className="peer sr-only" {...props} />
    <span
      className={cn(
        "flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border border-admin-border bg-admin-surface transition-colors peer-checked:border-admin-primary peer-checked:bg-admin-primary peer-focus-visible:ring-2 peer-focus-visible:ring-admin-ring peer-focus-visible:ring-offset-1",
        className,
      )}
    >
      {checked && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
    </span>
  </span>
));
Checkbox.displayName = "Checkbox";
