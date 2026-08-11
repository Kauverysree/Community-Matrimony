import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { OpenLoginModalButton } from "@/components/auth/OpenLoginModalButton";

export default function ForgotPasswordPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl shadow-zinc-200/60 sm:p-10">
        <div className="flex flex-col gap-1 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Reset your password</h1>
          <p className="text-sm text-zinc-500">Enter your email and we&apos;ll send you a reset link</p>
        </div>

        <div className="mt-8">
          <ForgotPasswordForm />
        </div>

        <p className="mt-8 text-center text-sm text-zinc-500">
          Remembered your password?{" "}
          <OpenLoginModalButton className="font-semibold text-accent hover:underline">
            Sign in
          </OpenLoginModalButton>
        </p>
      </div>
    </div>
  );
}
