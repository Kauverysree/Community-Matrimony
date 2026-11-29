import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export interface WizardStep {
  title: string;
  description: string;
}

export function WizardStepper({
  steps,
  current,
  onStepClick,
}: {
  steps: WizardStep[];
  current: number;
  onStepClick?: (index: number) => void;
}) {
  return (
    <ol className="flex flex-col gap-0 sm:flex-row sm:items-start sm:gap-2">
      {steps.map((step, i) => {
        const state = i < current ? "done" : i === current ? "active" : "upcoming";
        return (
          <li key={step.title} className="flex flex-1 items-start gap-2 sm:flex-col">
            <button
              type="button"
              onClick={() => onStepClick?.(i)}
              disabled={!onStepClick}
              className="flex w-full items-start gap-2 text-left sm:flex-col disabled:cursor-default"
            >
              <div className="flex items-center gap-2 sm:w-full">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors",
                    state === "done" && "bg-admin-primary text-white",
                    state === "active" && "bg-admin-primary/15 text-admin-primary ring-2 ring-admin-primary",
                    state === "upcoming" && "bg-admin-surface-2 text-zinc-400",
                    onStepClick && "hover:ring-2 hover:ring-admin-primary/50",
                  )}
                >
                  {state === "done" ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <div className="hidden sm:block h-px flex-1 bg-admin-border last:hidden" />
              </div>
              <div className="pb-3 sm:pb-0">
                <p className={cn("text-xs font-semibold", state === "upcoming" ? "text-zinc-400" : "text-zinc-800 dark:text-zinc-100")}>
                  {step.title}
                </p>
                <p className="hidden text-[11px] text-zinc-400 sm:block">{step.description}</p>
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
