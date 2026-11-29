"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, ChevronDown, Eye, EyeOff, Heart, KeyRound, Loader2, Lock, Mail, Phone, X } from "lucide-react";
import { useForm } from "react-hook-form";

import { login, requestLoginOtp, verifyLoginOtp, type LoginResponse } from "@/lib/api/auth";
import { extractApiErrorMessage } from "@/lib/api/client";
import { getMyProfile } from "@/lib/api/profiles";
import { hasAdminRole, useAuthStore } from "@/lib/stores/auth-store";
import { useLanguageStore } from "@/lib/stores/language-store";
import {
  isMobileIdentifier,
  loginOtpEmailRequestSchema,
  loginOtpPhoneRequestSchema,
  loginOtpVerifySchema,
  loginSchema,
  normalizeMobile,
  type LoginFormValues,
  type LoginOtpEmailRequestValues,
  type LoginOtpPhoneRequestValues,
  type LoginOtpVerifyValues,
} from "@/lib/validators/auth";
import loginBackground from "@/app/assets/1.png";

// Brand lockup text - swap here to rebrand the modal in one place.
const BRAND_WORDMARK = "Community";
const BRAND_SUB = "Matrimony";
const BRAND_NAME = `${BRAND_WORDMARK} ${BRAND_SUB}`;

// "Remember me" was dropped from the UI; sessions are always persisted so the
// setSession payload stays identical to before.
const KEEP_LOGGED_IN = true;

const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-wed-pink/40";
const inputField =
  "h-11 w-full rounded-xl border border-wed-petal bg-white pl-10 pr-3 text-sm text-zinc-800 caret-zinc-900 placeholder:text-zinc-400 focus:border-wed-pink focus:outline-none focus:ring-2 focus:ring-wed-pink/25";
const inputIcon = "pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400";
const primaryButton = `flex h-11 w-full items-center justify-center rounded-full bg-gradient-to-r from-wed-fuchsia to-wed-pink text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgb(201_47_115_/_0.7)] transition hover:brightness-105 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50 ${focusRing}`;
const textLink = `font-medium text-wed-flamingo hover:underline ${focusRing}`;
const subtleLink = `text-xs text-zinc-500 transition-colors hover:text-wed-flamingo ${focusRing}`;
const fieldError = "mt-1 text-xs text-red-600";

/**
 * Desktop card geometry. The card keeps the artwork's exact aspect ratio so
 * the whole picture shows with no crop or zoom, and its width is whichever
 * is smallest of: a comfortable max, the viewport width, or the width that
 * still fits the viewport height. Result: the window always fits on screen.
 */
const CARD_ASPECT = "lg:aspect-[1542/1020]";
const CARD_WIDTH = "lg:w-[min(1120px,92vw,calc((100vh_-_3rem)*1.5118))] lg:max-w-none";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Submit-button content: label followed by an arrow, or a spinner while pending. */
function ButtonContent({ label, pending }: { label: string; pending: boolean }) {
  return (
    <>
      {label}
      {pending ? (
        <Loader2 className="ml-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
      )}
    </>
  );
}

export interface LoginCardProps {
  /**
   * "card": a rounded 3:2 window sized to fit the viewport (used by the modal).
   * "fullscreen": the artwork fills the whole viewport edge to edge (the landing page).
   */
  variant?: "card" | "fullscreen";
  /** When provided, a close (X) button is rendered in the card's top-right corner. */
  onClose?: () => void;
  /** Called after a successful sign-in, before the redirect (the modal uses it to close). */
  onSignedIn?: () => void;
  /** Extra classes merged onto the outer card. */
  className?: string;
  /** Focus the identifier field on mount. Default true. */
  autoFocus?: boolean;
}

/**
 * The login window: one rounded 3:2 card showing the artwork in full, with the
 * brand lockup / language pill / optional close pinned to its corners and the
 * glass form panel over the empty right-hand side. Shared by the landing page
 * (rendered inline) and LoginModal (rendered over a backdrop).
 */
export function LoginCard({
  variant = "card",
  onClose,
  onSignedIn,
  className = "",
  autoFocus = true,
}: LoginCardProps) {
  const fullscreen = variant === "fullscreen";
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const setProfile = useAuthStore((state) => state.setProfile);
  const language = useLanguageStore((state) => state.language);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  const [formError, setFormError] = useState<string | null>(null);
  const [loginMode, setLoginMode] = useState<"password" | "otp-email" | "otp-code">("password");
  const [otpChannel, setOtpChannel] = useState<"email" | "phone">("email");
  const [otpIdentifier, setOtpIdentifier] = useState<string | null>(null);
  const [otpNotice, setOtpNotice] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const {
    register: registerOtpEmail,
    handleSubmit: handleOtpEmailSubmit,
    reset: resetOtpEmailForm,
    formState: { errors: otpEmailErrors, isSubmitting: isSendingOtpEmail },
  } = useForm<LoginOtpEmailRequestValues>({ resolver: zodResolver(loginOtpEmailRequestSchema) });

  const {
    register: registerOtpPhone,
    handleSubmit: handleOtpPhoneSubmit,
    reset: resetOtpPhoneForm,
    formState: { errors: otpPhoneErrors, isSubmitting: isSendingOtpPhone },
  } = useForm<LoginOtpPhoneRequestValues>({ resolver: zodResolver(loginOtpPhoneRequestSchema) });

  const {
    register: registerOtpCode,
    handleSubmit: handleOtpCodeSubmit,
    reset: resetOtpCodeForm,
    formState: { errors: otpCodeErrors, isSubmitting: isVerifyingOtp },
  } = useForm<LoginOtpVerifyValues>({ resolver: zodResolver(loginOtpVerifySchema) });

  // Put the cursor in the identifier field as soon as the card mounts.
  useEffect(() => {
    if (autoFocus) document.getElementById("modal-identifier")?.focus();
  }, [autoFocus]);

  // Shared tail of every successful sign-in (password or OTP): store the
  // session, load the member's own profile (admins have none), then route
  // by role. POST /auth/login resolves the identifier server-side as an
  // email, a scoped-admin username or a mobile number.
  async function completeSignIn(response: LoginResponse) {
    setSession(response.user, response.tokens.access_token, response.tokens.refresh_token, KEEP_LOGGED_IN);
    const isAdmin = hasAdminRole(response.user);
    if (isAdmin) {
      setProfile(null);
    } else {
      try {
        setProfile(await getMyProfile());
      } catch {
        // No profile row yet (e.g. a login created by an admin) - the
        // dashboard handles the empty state; nothing to block on here.
        setProfile(null);
      }
    }
    onSignedIn?.();
    router.push(isAdmin ? "/admin" : "/dashboard");
  }

  async function onSubmit(values: LoginFormValues) {
    setFormError(null);
    const identifier = values.identifier.trim();
    try {
      const response = await login(
        isMobileIdentifier(identifier) ? normalizeMobile(identifier) : identifier,
        values.password,
      );
      await completeSignIn(response);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, "Invalid email/mobile number or password"));
    }
  }

  async function onRequestOtp(values: LoginOtpEmailRequestValues | LoginOtpPhoneRequestValues) {
    setFormError(null);
    try {
      const identifier = values.identifier.trim();
      const normalized = isMobileIdentifier(identifier) ? normalizeMobile(identifier) : identifier;
      const { message } = await requestLoginOtp(normalized);
      setOtpIdentifier(normalized);
      setOtpNotice(message);
      setLoginMode("otp-code");
      resetOtpCodeForm();
    } catch (error) {
      setFormError(extractApiErrorMessage(error, "Something went wrong. Please try again."));
    }
  }

  async function onVerifyOtp(values: LoginOtpVerifyValues) {
    setFormError(null);
    if (!otpIdentifier) return;
    try {
      const response = await verifyLoginOtp(otpIdentifier, values.code);
      await completeSignIn(response);
    } catch (error) {
      setFormError(extractApiErrorMessage(error, "Invalid or expired code"));
    }
  }

  function switchMode(mode: "password" | "otp-email") {
    setFormError(null);
    setOtpNotice(null);
    setLoginMode(mode);
  }

  // No Google OAuth client is configured for this deployment yet (there is
  // no /auth/google route in auth-service). Say so instead of failing quietly.
  function handleGoogleSignIn() {
    setFormError("Google sign-in isn't enabled for this site yet - please sign in with your email or mobile number.");
  }

  const outerClass = fullscreen
    ? "relative min-h-screen w-full overflow-hidden bg-wed-blush"
    : `relative w-full max-w-md overflow-hidden rounded-[28px] bg-wed-blush shadow-[0_30px_80px_-24px_rgb(107_33_77_/_0.55)] ${CARD_ASPECT} ${CARD_WIDTH}`;

  return (
    <div className={`${outerClass} ${className}`}>
      <Image
        src={loginBackground}
        alt=""
        fill
        priority
        quality={90}
        placeholder="blur"
        sizes={fullscreen ? "100vw" : "(min-width: 1024px) 1120px, 100vw"}
        className={`object-cover object-[80%_center] ${fullscreen ? "lg:object-[left_38%]" : "lg:object-left"}`}
      />

      {/* Brand lockup - top-left of the card */}
      <div className={`absolute left-5 top-5 z-10 flex items-center gap-2 ${fullscreen ? "lg:left-12 lg:top-9" : "lg:left-8 lg:top-7"}`}>
        <Heart className="h-7 w-7 text-wed-magenta" strokeWidth={1.5} aria-hidden="true" />
        <div className="leading-none">
          <p className="text-[22px] text-wed-mulberry" style={{ fontFamily: "var(--font-display)" }}>
            {BRAND_WORDMARK}
          </p>
          <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.3em] text-wed-magenta/80">
            {BRAND_SUB}
          </p>
        </div>
      </div>

      {/* Language pill + close - top-right of the card */}
      <div className={`absolute right-4 top-4 z-10 flex items-center gap-2 ${fullscreen ? "lg:right-10 lg:top-8" : "lg:right-6 lg:top-6"}`}>
        <button
          type="button"
          onClick={() => setLanguage(language === "en" ? "ta" : "en")}
          aria-label={language === "en" ? "Language: English. Switch to Tamil" : "Language: Tamil. Switch to English"}
          className={`flex h-7 items-center gap-1 rounded-full bg-white/70 px-3 text-[11px] font-semibold text-wed-mulberry backdrop-blur transition-colors hover:bg-white/90 ${focusRing}`}
        >
          {language === "en" ? "EN" : "த"}
          <ChevronDown className="h-3 w-3" aria-hidden="true" />
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/70 text-wed-mulberry backdrop-blur transition-colors hover:bg-white/90 ${focusRing}`}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Small caption in the bottom-left corner, as in the design */}
      <p className={`pointer-events-none absolute z-10 hidden text-[10px] font-semibold uppercase tracking-[0.35em] text-wed-mulberry/60 lg:block ${fullscreen ? "bottom-8 left-12" : "bottom-5 left-8"}`}>
        Respect &nbsp;|&nbsp; Togetherness
      </p>

      {/* Glass form panel - stacked under the art on mobile, pinned to the
          right 37% of the card on desktop, vertically centred. */}
      <div
        className={`relative z-10 px-4 pb-5 pt-[7.5rem] sm:px-6 lg:absolute lg:top-1/2 lg:-translate-y-1/2 lg:p-0 ${
          fullscreen
            ? "lg:right-[7vw] lg:w-[34vw] lg:min-w-[400px] lg:max-w-[520px]"
            : "lg:right-[6.5%] lg:w-[37%] lg:min-w-[340px]"
        }`}
      >
        <div className="rounded-[22px] border border-white/60 bg-white/85 px-6 py-6 shadow-[0_20px_60px_-20px_rgb(107_33_77_/_0.35)] backdrop-blur-xl sm:px-7">
          <div className="text-center">
            <h2
              id="login-modal-title"
              className="text-[28px] leading-tight text-wed-mulberry"
              style={{ fontFamily: "var(--font-display)" }}
            >
              Welcome Back
            </h2>
            <p className="mt-1 text-[13px] text-zinc-500">
              {loginMode === "password" ? "Sign in to continue your journey" : "Sign in with a one-time code"}
            </p>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {formError}
            </div>
          )}

          <div className="mt-5">
            {loginMode === "password" && (
              <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-3.5">
                <div>
                  <label htmlFor="modal-identifier" className="sr-only">
                    Email, mobile number or username
                  </label>
                  <div className="relative">
                    <Mail className={inputIcon} aria-hidden="true" />
                    <input
                      id="modal-identifier"
                      type="text"
                      autoComplete="username"
                      placeholder="Email or Mobile Number"
                      aria-invalid={!!errors.identifier}
                      className={inputField}
                      {...register("identifier")}
                    />
                  </div>
                  {errors.identifier && <p className={fieldError}>{errors.identifier.message}</p>}
                </div>

                <div>
                  <label htmlFor="modal-password" className="sr-only">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className={inputIcon} aria-hidden="true" />
                    <input
                      id="modal-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Password"
                      aria-invalid={!!errors.password}
                      className={`${inputField} pr-10`}
                      {...register("password")}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className={`absolute right-3.5 top-1/2 -translate-y-1/2 rounded text-zinc-400 transition-colors hover:text-zinc-700 ${focusRing}`}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password && <p className={fieldError}>{errors.password.message}</p>}
                  <div className="mt-2 text-right">
                    <Link href="/forgot-password" onClick={onClose} className={`text-xs ${textLink}`}>
                      Forgot Password?
                    </Link>
                  </div>
                </div>

                <button type="submit" disabled={isSubmitting} className={primaryButton}>
                  <ButtonContent label="Sign In" pending={isSubmitting} />
                </button>
              </form>
            )}

            {loginMode === "otp-email" && (
              <div className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-1 rounded-full border border-wed-petal bg-white p-1">
                  {(["email", "phone"] as const).map((channel) => (
                    <button
                      key={channel}
                      type="button"
                      onClick={() => {
                        setFormError(null);
                        setOtpChannel(channel);
                      }}
                      aria-pressed={otpChannel === channel}
                      className={`h-8 rounded-full text-xs font-semibold transition-colors ${focusRing} ${
                        otpChannel === channel
                          ? "bg-gradient-to-r from-wed-fuchsia to-wed-pink text-white"
                          : "text-zinc-500 hover:text-wed-flamingo"
                      }`}
                    >
                      {channel === "email" ? "Email" : "Mobile"}
                    </button>
                  ))}
                </div>

                {otpChannel === "email" ? (
                  <form onSubmit={handleOtpEmailSubmit(onRequestOtp)} noValidate className="flex flex-col gap-3.5">
                    <div>
                      <label htmlFor="modal-otp-email" className="sr-only">
                        Email
                      </label>
                      <div className="relative">
                        <Mail className={inputIcon} aria-hidden="true" />
                        <input
                          id="modal-otp-email"
                          type="email"
                          autoComplete="email"
                          placeholder="Email"
                          aria-invalid={!!otpEmailErrors.identifier}
                          className={inputField}
                          {...registerOtpEmail("identifier")}
                        />
                      </div>
                      {otpEmailErrors.identifier && (
                        <p className={fieldError}>{otpEmailErrors.identifier.message}</p>
                      )}
                    </div>
                    <button type="submit" disabled={isSendingOtpEmail} className={primaryButton}>
                      <ButtonContent label="Send Code" pending={isSendingOtpEmail} />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleOtpPhoneSubmit(onRequestOtp)} noValidate className="flex flex-col gap-3.5">
                    <div>
                      <label htmlFor="modal-otp-phone" className="sr-only">
                        Mobile number
                      </label>
                      <div className="relative">
                        <Phone className={inputIcon} aria-hidden="true" />
                        <input
                          id="modal-otp-phone"
                          type="tel"
                          autoComplete="tel"
                          placeholder="Mobile Number"
                          aria-invalid={!!otpPhoneErrors.identifier}
                          className={inputField}
                          {...registerOtpPhone("identifier")}
                        />
                      </div>
                      {otpPhoneErrors.identifier && (
                        <p className={fieldError}>{otpPhoneErrors.identifier.message}</p>
                      )}
                    </div>
                    <button type="submit" disabled={isSendingOtpPhone} className={primaryButton}>
                      <ButtonContent label="Send Code" pending={isSendingOtpPhone} />
                    </button>
                  </form>
                )}
              </div>
            )}

            {loginMode === "otp-code" && (
              <form onSubmit={handleOtpCodeSubmit(onVerifyOtp)} noValidate className="flex flex-col gap-3.5">
                {otpNotice && (
                  <p role="status" className="text-center text-xs text-zinc-500">
                    {otpNotice}
                  </p>
                )}
                <div>
                  <label htmlFor="modal-otp-code" className="sr-only">
                    Login code
                  </label>
                  <div className="relative">
                    <KeyRound className={inputIcon} aria-hidden="true" />
                    <input
                      id="modal-otp-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="Login Code"
                      aria-invalid={!!otpCodeErrors.code}
                      className={`${inputField} tracking-widest`}
                      {...registerOtpCode("code")}
                    />
                  </div>
                  {otpCodeErrors.code && <p className={fieldError}>{otpCodeErrors.code.message}</p>}
                </div>
                <button type="submit" disabled={isVerifyingOtp} className={primaryButton}>
                  <ButtonContent label="Verify & Sign In" pending={isVerifyingOtp} />
                </button>
                <button type="button" onClick={() => switchMode("otp-email")} className={`text-xs ${textLink}`}>
                  Use a different email or mobile number
                </button>
              </form>
            )}
          </div>

          {/* Divider + alternate sign-in options */}
          <div className="my-4 flex items-center gap-3 text-[11px] text-zinc-400">
            <span className="flex-1 border-t border-wed-petal" />
            or
            <span className="flex-1 border-t border-wed-petal" />
          </div>

          <div className="flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className={`flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-wed-petal bg-white text-sm font-medium text-zinc-700 transition-colors hover:bg-wed-blush/60 ${focusRing}`}
            >
              <GoogleIcon />
              Continue with Google
            </button>
            <button
              type="button"
              onClick={() => switchMode(loginMode === "password" ? "otp-email" : "password")}
              className={subtleLink}
            >
              {loginMode === "password" ? "Login via OTP" : "Back to password login"}
            </button>
          </div>

          <p className="mt-3 text-center text-xs text-zinc-500">
            New to {BRAND_NAME}?{" "}
            <Link
              href="/register"
              onClick={onClose}
              className={`inline-flex items-center gap-1 font-semibold text-wed-flamingo hover:underline ${focusRing}`}
            >
              Create Account
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
