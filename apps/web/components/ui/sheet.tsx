"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

import { cn } from "@/lib/utils";

export function Sheet({
  open,
  onOpenChange,
  side = "left",
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: "left" | "right";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex">
          <motion.div
            className="absolute inset-0 bg-black/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => onOpenChange(false)}
          />
          <motion.div
            initial={{ x: side === "left" ? "-100%" : "100%" }}
            animate={{ x: 0 }}
            exit={{ x: side === "left" ? "-100%" : "100%" }}
            transition={{ type: "tween", duration: 0.2 }}
            className={cn(
              "relative z-10 flex h-full w-72 flex-col border-r border-admin-border bg-admin-sidebar text-admin-sidebar-foreground shadow-2xl",
              side === "right" && "ml-auto border-l border-r-0",
              className,
            )}
          >
            <button
              onClick={() => onOpenChange(false)}
              className="absolute right-3 top-3 rounded-md p-1.5 text-admin-sidebar-foreground/70 hover:bg-admin-primary-light hover:text-admin-primary-dark"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
