"use client";

import Image, { type StaticImageData } from "next/image";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { PROFILE_FOR_OPTIONS, quickInterestSchema, type QuickInterestFormValues } from "@/lib/validators/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

interface HeroRegisterCardProps {
  /** Optional member photo used as the card header's fill background. */
  photo?: StaticImageData;
}

export function HeroRegisterCard({ photo }: HeroRegisterCardProps) {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<QuickInterestFormValues>({ resolver: zodResolver(quickInterestSchema) });

  // This card only captures a lead — Auth Service owns credentials (email +
  // password) and doesn't store name/phone/relationship yet, so we forward
  // these as prefill hints to the full /register form rather than persisting
  // them here.
  function onSubmit(values: QuickInterestFormValues) {
    // "Admin" isn't a family relationship like the rest of the options — it's
    // an entry point into the admin panel. TEMPORARY: AdminGuard is bypassed
    // right now for UI preview, so this goes straight to /admin with no
    // login step at all; restore the /bootstrap-admin detour once that
    // bypass (components/auth/admin-guard.tsx) is removed.
    if (values.profileFor === "admin") {
      router.push("/admin");
      return;
    }

    const params = new URLSearchParams({
      name: values.name,
      phone: values.phone,
      for: values.profileFor,
    });
    router.push(`/register?${params.toString()}`);
  }

  return (
    <Card className="w-full max-w-xl rounded-[30px] border-white/40 bg-white/85 shadow-2xl backdrop-blur-xl">
      <CardHeader className="relative h-36 items-center justify-end overflow-hidden rounded-t-[inherit] p-6 text-center">
        {photo && <Image src={photo} alt="" fill className="object-cover object-[center_30%]" />}
        <div className="absolute inset-0 bg-gradient-to-t from-rose-900/80 via-rose-700/40 to-rose-500/10" />
        <CardTitle className="relative text-xl text-white drop-shadow-sm">Create a Matrimony Profile</CardTitle>
      </CardHeader>
      <CardContent className="pt-6">
        <p className="mb-4 text-center text-sm font-medium text-zinc-700 dark:text-zinc-300">
          Find your perfect match
        </p>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Select
              defaultValue=""
              className="h-11 rounded-xl border-zinc-200 bg-white/90 focus-visible:border-rose-400 focus-visible:ring-rose-400"
              {...register("profileFor")}
            >
              <option value="" disabled>
                Profile created for
              </option>
              {PROFILE_FOR_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
            {errors.profileFor && (
              <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.profileFor.message}</p>
            )}
          </div>

          <div>
            <Input
              placeholder="Enter the name"
              className="h-11 rounded-xl border-zinc-200 bg-white/90 focus-visible:border-rose-400 focus-visible:ring-rose-400"
              {...register("name")}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>}
          </div>

          <div className="sm:col-span-2">
            <div className="flex gap-2">
              <span className="flex h-11 items-center rounded-xl border border-zinc-200 bg-white/90 px-3 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                +91
              </span>
              <Input
                placeholder="Enter Number"
                inputMode="numeric"
                className="h-11 rounded-xl border-zinc-200 bg-white/90 focus-visible:border-rose-400 focus-visible:ring-rose-400"
                {...register("phone")}
              />
            </div>
            {errors.phone && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors.phone.message}</p>}
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            size="lg"
            className="mt-2 rounded-full bg-gradient-to-r from-rose-600 to-pink-500 shadow-md hover:from-rose-700 hover:to-pink-600 sm:col-span-2"
          >
            Register Free →
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
