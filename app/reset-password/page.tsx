import Link from "next/link";

import { OpenLoginModalButton } from "@/components/auth/OpenLoginModalButton";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = { title: "Set a new password · Community Matrimony" };

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const { token } = await searchParams;

  return (
    <div className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top_left,_var(--color-wed-cream),_var(--color-wed-blush)_45%,_var(--color-wed-petal))] px-4 py-16 dark:bg-black">
      <Card className="w-full max-w-sm border-white/60 bg-white/85 shadow-[0_20px_60px_-20px_rgb(107_33_77_/_0.35)] backdrop-blur-xl">
        <CardHeader>
          <CardTitle className="font-heading text-[26px] font-normal">Set a new password</CardTitle>
          <CardDescription>
            {token
              ? "Choose a strong password you haven't used before."
              : "This reset link is missing its token. Request a fresh link below."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {token ? (
            <ResetPasswordForm token={token} />
          ) : (
            <Link
              href="/forgot-password"
              className="block rounded-full bg-wed-flamingo px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-wed-fuchsia"
            >
              Request a new reset link
            </Link>
          )}
          <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Remembered it after all?{" "}
            <OpenLoginModalButton className="font-semibold text-wed-flamingo hover:underline">
              Sign in
            </OpenLoginModalButton>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
