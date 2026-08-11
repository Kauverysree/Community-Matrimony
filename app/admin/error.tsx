"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <Heart className="h-9 w-9 fill-admin-primary text-admin-primary drop-shadow" />
      <h1 className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">Something went wrong</h1>
      <p className="max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
        This part of the admin panel hit an error. Try again, or head back to the dashboard.
      </p>
      <div className="mt-2 flex items-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link href="/admin" className={cn(buttonVariants({ variant: "outline" }))}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
