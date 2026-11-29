"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { login, register as registerUser } from "@/lib/api/auth";
import { extractApiErrorMessage } from "@/lib/api/client";
import { getMyProfile } from "@/lib/api/profiles";
import { useAuthStore } from "@/lib/stores/auth-store";
import {
  MINIMUM_REGISTRATION_AGE,
  PROFILE_TYPE_OPTIONS,
  normalizeMobile,
  registerSchema,
  type RegisterFormValues,
} from "@/lib/validators/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface RegisterFormProps {
  defaultPhone?: string;
  defaultName?: string;
  /** Pre-selects bride/groom when the quick-interest form told us who the
   *  profile is for ("daughter"/"sister" → bride, "son"/"brother" → groom). */
  defaultProfileType?: "bride" | "groom";
}

function latestAllowedBirthDate(): string {
  const now = new Date();
  const cutoff = new Date(now.getFullYear() - MINIMUM_REGISTRATION_AGE, now.getMonth(), now.getDate());
  return cutoff.toISOString().slice(0, 10);
}

const errorText = "text-xs text-red-600 dark:text-red-400";

export function RegisterForm({ defaultPhone, defaultName, defaultProfileType }: RegisterFormProps) {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const setProfile = useAuthStore((state) => state.setProfile);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register: registerField,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      phone: defaultPhone ? normalizeMobile(defaultPhone) : "",
      fullName: defaultName ?? "",
      profileType: defaultProfileType,
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    setFormError(null);
    setSuccessMessage(null);
    const phone = normalizeMobile(values.phone);
    try {
      await registerUser({
        email: values.email,
        password: values.password,
        phone,
        full_name: values.fullName,
        profile_type: values.profileType,
        date_of_birth: values.dateOfBirth,
      });
    } catch (error) {
      setFormError(extractApiErrorMessage(error, "Could not create your account"));
      return;
    }

    // Account + profile exist: sign the member straight in and take them to
    // their (pending-approval) profile so they can complete it.
    try {
      const response = await login(values.email, values.password);
      setSession(response.user, response.tokens.access_token, response.tokens.refresh_token, true);
      try {
        setProfile(await getMyProfile());
      } catch {
        // Profile fetch is best-effort here; /dashboard/my-profile reloads it.
      }
      setSuccessMessage("Account created. Taking you to your profile...");
      router.push("/dashboard/my-profile");
    } catch {
      setSuccessMessage("Account created successfully. Please sign in.");
      router.push("/");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      {formError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300"
        >
          {formError}
        </div>
      )}
      {successMessage && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
        >
          {successMessage}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fullName">Full name</Label>
        <Input id="fullName" autoComplete="name" placeholder="As on your ID" {...registerField("fullName")} />
        {errors.fullName && <p className={errorText}>{errors.fullName.message}</p>}
      </div>

      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-sm font-medium">Profile for</legend>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Profile type">
          {PROFILE_TYPE_OPTIONS.map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-center justify-center gap-2 rounded-full border border-wed-petal bg-white/70 px-3 py-2 text-sm font-medium text-zinc-700 transition-colors has-[:checked]:border-wed-flamingo has-[:checked]:bg-wed-petal/60 has-[:checked]:text-wed-mulberry dark:bg-zinc-900 dark:text-zinc-200"
            >
              <input type="radio" value={option.value} className="sr-only" {...registerField("profileType")} />
              {option.label}
            </label>
          ))}
        </div>
        {errors.profileType && <p className={errorText}>{errors.profileType.message}</p>}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="dateOfBirth">Date of birth</Label>
        <Input
          id="dateOfBirth"
          type="date"
          autoComplete="bday"
          max={latestAllowedBirthDate()}
          {...registerField("dateOfBirth")}
        />
        {errors.dateOfBirth && <p className={errorText}>{errors.dateOfBirth.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" {...registerField("email")} />
        {errors.email && <p className={errorText}>{errors.email.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone">Mobile number</Label>
        <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel" placeholder="98765 43210" {...registerField("phone")} />
        {errors.phone && <p className={errorText}>{errors.phone.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...registerField("password")}
        />
        {errors.password && <p className={errorText}>{errors.password.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirmPassword">Confirm password</Label>
        <Input
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...registerField("confirmPassword")}
        />
        {errors.confirmPassword && <p className={errorText}>{errors.confirmPassword.message}</p>}
      </div>

      <Button type="submit" disabled={isSubmitting} className="mt-2">
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
