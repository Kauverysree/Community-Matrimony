"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function RootError({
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
    <div className="flex min-h-[60vh] w-full flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <Heart className="h-9 w-9 fill-wed-flamingo text-wed-flamingo drop-shadow" />
      <h1 className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">Something went wrong</h1>
      <p className="max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
        We hit a snag loading this page. Please try again - if it keeps happening, come back a little later.
      </p>
      <div className="mt-2 flex items-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className={cn(buttonVariants({ variant: "outline" }))}>
          Go home
        </Link>
      </div>
    </div>
  );
}
