import Image from "next/image";
import Link from "next/link";
import { ClipboardCheck, UserPlus } from "lucide-react";

import heroImage from "@/app/assets/optimized/1.jpg";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WelcomeHero() {
  return (
    <div className="relative flex flex-col overflow-hidden rounded-2xl border border-admin-border bg-gradient-to-br from-admin-primary-light via-admin-surface to-admin-surface sm:flex-row">
      <div className="flex flex-1 flex-col justify-center gap-3 p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-admin-primary">Welcome back</p>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Hello, Admin 👋</h1>
        <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">
          Your dashboard is ready. Metrics will appear here once member activity starts coming in.
        </p>
        <div className="mt-1 flex flex-wrap gap-2.5">
          <Link href="/admin/approvals" className={cn(buttonVariants({ size: "sm" }))}>
            <ClipboardCheck className="h-4 w-4" /> Review Approvals
          </Link>
          <Link href="/admin/brides/new" className={cn(buttonVariants({ size: "sm", variant: "outline" }))}>
            <UserPlus className="h-4 w-4" /> Create Profile
          </Link>
        </div>
      </div>
      <div className="relative hidden w-80 shrink-0 lg:w-96 sm:block">
        <Image
          src={heroImage}
          alt="Wedding ceremony"
          fill
          sizes="384px"
          className="object-cover object-[center_25%]"
          placeholder="blur"
        />
        <div className="absolute inset-0 bg-gradient-to-l from-transparent to-admin-surface/40" />
      </div>
    </div>
  );
}
