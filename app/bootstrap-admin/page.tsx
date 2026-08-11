"use client";

import { useState } from "react";
import { notFound, useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { login, registerAdminBypass } from "@/lib/api/auth";
import { extractApiErrorMessage } from "@/lib/api/client";
import { useAuthStore } from "@/lib/stores/auth-store";
import { DEMO_LOGIN_ENABLED } from "@/lib/config/demo-mode";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({
  email: z.string().min(1, "Email is required").email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

type FormValues = z.infer<typeof schema>;

export default function AdminBootstrapPage() {
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  // Gated by DEMO_LOGIN_ENABLED (defaults false): the backend already 404s
  // POST /auth/register-admin outside dev/staging/local/test, this mirrors
  // that on the frontend so the page doesn't render a working form (or ever
  // call the endpoint) in a build where the flag isn't set. Hooks above run
  // unconditionally every render, so this early exit is rules-of-hooks safe.
  if (!DEMO_LOGIN_ENABLED) {
    notFound();
  }

  async function onSubmit(values: FormValues) {
    setFormError(null);
    try {
      await registerAdminBypass(values.email, values.password);
      const { user, tokens } = await login(values.email, values.password);
      setSession(user, tokens.access_token, tokens.refresh_token);
      router.push("/admin");
    } catch (error) {
      setFormError(extractApiErrorMessage(error, "Could not create the admin account"));
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Preview the Admin Panel</CardTitle>
          <CardDescription>
            Temporary bypass: creates an account with the admin role and no invite required, purely so you
            can see the admin panel UI. Remove before production.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {formError && (
              <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {formError}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@example.com" {...register("email")} />
              {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="••••••••" {...register("password")} />
              {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}
            </div>

            <Button type="submit" disabled={isSubmitting} className="mt-2">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Create Admin Account
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
