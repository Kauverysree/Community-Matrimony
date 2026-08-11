"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { useForm } from "react-hook-form";

import { login } from "@/lib/api/auth";
import { extractApiErrorMessage } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useUIStore } from "@/lib/stores/ui-store";
import { DEMO_LOGIN_ENABLED } from "@/lib/config/demo-mode";
import { isEmailIdentifier, loginSchema, type LoginFormValues } from "@/lib/validators/auth";
import { BRIDE_PREVIEW_ID } from "@/lib/demo/bride-profile";
import { BackgroundShapes } from "@/components/decor/BackgroundShapes";
import { FloatingHearts } from "@/components/decor/FloatingHearts";
import { DotPattern } from "@/components/decor/DotPattern";

export function LoginModal() {
  const isOpen = useUIStore((state) => state.isLoginModalOpen);
  const closeLoginModal = useUIStore((state) => state.closeLoginModal);
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);

  const [formError, setFormError] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState(false);
  const [keepLoggedIn, setKeepLoggedIn] = useState(true);

  // TEMPORARY / INSECURE: lets the admin panel be previewed without a live
  // backend. Accepts either the plain "superadmin" / "admin" pair or the
  // seeded admin@communitymatrimony.com credentials. Gated by
  // DEMO_LOGIN_ENABLED (see lib/config/demo-mode.ts) — defaults to false, so
  // this credential check never runs in a build where the flag isn't set.
  // Remove once real auth is wired up.
  function tryAdminBypass(identifier: string, password: string): boolean {
    if (!DEMO_LOGIN_ENABLED) return false;
    const id = identifier.trim().toLowerCase();
    const isAdminId = id === "admin" || id === "superadmin" || id === "admin@communitymatrimony.com";
    const isAdminPassword = password === "admin" || password === "Admin@1234";
    if (!isAdminId || !isAdminPassword) return false;

    setSession(
      {
        id: "admin-preview",
        email: "admin@communitymatrimony.com",
        phone: null,
        is_active: true,
        is_email_verified: true,
        is_phone_verified: true,
        roles: ["admin"],
      },
      "preview-access-token",
      "preview-refresh-token",
      keepLoggedIn,
    );
    closeLoginModal();
    router.push("/admin");
    return true;
  }

  // TEMPORARY / DEV-ONLY: front-end-only preview login for the "bride"/"bride"
  // dev credentials requested for UI testing. The auth service only supports
  // email-format logins and has no username column, so this never touches the
  // backend — it's a mock session, same technique as tryAdminBypass above.
  // Gated by DEMO_LOGIN_ENABLED (see lib/config/demo-mode.ts) — defaults to
  // false, so this credential check never runs in a build where the flag
  // isn't set. Remove once real consumer accounts are used for testing.
  function tryBrideBypass(identifier: string, password: string): boolean {
    if (!DEMO_LOGIN_ENABLED) return false;
    const id = identifier.trim().toLowerCase();
    if (id !== "bride" || password !== "bride") return false;

    setSession(
      {
        id: BRIDE_PREVIEW_ID,
        email: "bride@demo.local",
        phone: null,
        is_active: true,
        is_email_verified: true,
        is_phone_verified: true,
        roles: ["user"],
      },
      "preview-access-token",
      "preview-refresh-token",
      keepLoggedIn,
    );
    closeLoginModal();
    router.push("/dashboard");
    return true;
  }

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  // Reset the form's transient state whenever the modal transitions to open.
  // This is "adjusting state when a prop changes" — React's documented
  // pattern for that case is to compare against the previous value in state
  // (not a ref — react-hooks/refs disallows reading/writing refs during
  // render) and set state directly during render when it differs, rather
  // than doing it in an effect (which is what triggered
  // react-hooks/set-state-in-effect here originally). The modal stays
  // mounted across open/close (AnimatePresence needs it mounted to play the
  // exit animation), so a `key` remount isn't an option; this achieves the
  // same net effect — form fields, error, and OTP notice all clear each
  // time the modal reopens.
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setFormError(null);
      setOtpNotice(false);
      reset();
    }
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeLoginModal();
    }
    if (isOpen) document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeLoginModal]);

  async function onSubmit(values: LoginFormValues) {
    setFormError(null);

    if (tryAdminBypass(values.identifier, values.password)) return;
    if (tryBrideBypass(values.identifier, values.password)) return;

    if (!isEmailIdentifier(values.identifier)) {
      setFormError("Mobile number sign-in isn't available yet — please sign in with your email for now.");
      return;
    }

    try {
      const response = await login(values.identifier, values.password);
      setSession(response.user, response.tokens.access_token, response.tokens.refresh_token, keepLoggedIn);
      closeLoginModal();
      router.push("/dashboard");
    } catch (error) {
      setFormError(extractApiErrorMessage(error, "Invalid email/mobile number or password"));
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="login-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/60 px-4 py-8 backdrop-blur-sm"
          onClick={closeLoginModal}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className="relative w-full max-w-md overflow-hidden rounded-[30px] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            {/* Decorative red/pink backdrop */}
            <BackgroundShapes />
            <FloatingHearts />
            <DotPattern className="absolute right-6 top-6" />

            <button
              type="button"
              onClick={closeLoginModal}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/30"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10 px-6 pb-8 pt-10 sm:px-8">
              <div className="mb-6 text-center">
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-white/80">Welcome</p>
                <h2
                  id="login-modal-title"
                  className="mt-1 text-5xl leading-tight text-white drop-shadow-sm"
                >
                  Back
                </h2>
              </div>

              {/* Glass card */}
              <div className="rounded-[24px] border border-white/40 bg-white/80 p-6 shadow-lg backdrop-blur-xl sm:p-7">
                <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
                  {formError && (
                    <div
                      role="alert"
                      className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                    >
                      {formError}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="modal-identifier" className="text-sm font-medium text-zinc-600">
                      Mobile No. / E-mail
                    </label>
                    <input
                      id="modal-identifier"
                      type="text"
                      autoComplete="username"
                      aria-invalid={!!errors.identifier}
                      className="h-12 rounded-xl border border-zinc-200 bg-white/90 px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                      {...register("identifier")}
                    />
                    {errors.identifier && <p className="text-xs text-red-600">{errors.identifier.message}</p>}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="modal-password" className="text-sm font-medium text-zinc-600">
                      Password
                    </label>
                    <input
                      id="modal-password"
                      type="password"
                      autoComplete="current-password"
                      aria-invalid={!!errors.password}
                      className="h-12 rounded-xl border border-zinc-200 bg-white/90 px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                      {...register("password")}
                    />
                    {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}
                  </div>

                  <label className="flex items-center gap-2 text-sm text-zinc-700">
                    <input
                      type="checkbox"
                      checked={keepLoggedIn}
                      onChange={(event) => setKeepLoggedIn(event.target.checked)}
                      className="h-4 w-4 accent-rose-500"
                    />
                    Remember me
                  </label>

                  <motion.button
                    type="submit"
                    disabled={isSubmitting}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-600 to-pink-500 text-base font-bold uppercase tracking-wide text-white shadow-md transition-shadow hover:shadow-lg disabled:pointer-events-none disabled:opacity-50"
                  >
                    {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    Login
                  </motion.button>

                  <p className="text-center text-sm">
                    <Link href="/forgot-password" onClick={closeLoginModal} className="text-rose-600 hover:underline">
                      Forgot password?
                    </Link>
                    <span className="mx-2 text-zinc-400">|</span>
                    <button
                      type="button"
                      onClick={() => setOtpNotice(true)}
                      className="text-rose-600 hover:underline"
                    >
                      Login Via OTP
                    </button>
                  </p>

                  {otpNotice && (
                    <p role="status" className="text-center text-xs text-zinc-500">
                      OTP-based login isn&apos;t available yet — please sign in with your password for now.
                    </p>
                  )}
                </form>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
