import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { OpenLoginModalButton } from "@/components/auth/OpenLoginModalButton";

export default function ForgotPasswordPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top_left,_var(--color-wed-cream),_var(--color-wed-blush)_45%,_var(--color-wed-petal))] px-4 py-12">
      <div className="w-full max-w-md rounded-[24px] border border-white/60 bg-white/85 p-8 shadow-[0_20px_60px_-20px_rgb(107_33_77_/_0.35)] backdrop-blur-xl sm:p-10">
        <div className="flex flex-col gap-1 text-center">
          <h1 className="font-heading text-[28px] leading-tight text-wed-mulberry">Reset your password</h1>
          <p className="text-sm text-zinc-500">Enter your email and we&apos;ll send you a reset link</p>
        </div>

        <div className="mt-8">
          <ForgotPasswordForm />
        </div>

        <p className="mt-8 text-center text-sm text-zinc-500">
          Remembered your password?{" "}
          <OpenLoginModalButton className="font-semibold text-wed-flamingo hover:underline">
            Sign in
          </OpenLoginModalButton>
        </p>
      </div>
    </div>
  );
}
