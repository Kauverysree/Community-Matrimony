import { OpenLoginModalButton } from "@/components/auth/OpenLoginModalButton";
import { RegisterForm } from "@/components/auth/register-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PROFILE_FOR_OPTIONS } from "@/lib/validators/auth";

interface RegisterPageProps {
  searchParams: Promise<{ name?: string; phone?: string; for?: string }>;
}

// The quick-interest form asks who the profile is for; a female relation
// implies a bride profile, a male one a groom profile. "myself"/"relative"/
// "friend" leave it for the member to choose.
function profileTypeFor(value: string | undefined): "bride" | "groom" | undefined {
  if (value === "daughter" || value === "sister") return "bride";
  if (value === "son" || value === "brother") return "groom";
  return undefined;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const profileForLabel = PROFILE_FOR_OPTIONS.find((option) => option.value === params.for)?.label;

  return (
    <div className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top_left,_var(--color-wed-cream),_var(--color-wed-blush)_45%,_var(--color-wed-petal))] px-4 py-16 dark:bg-black">
      <Card className="w-full max-w-sm border-white/60 bg-white/85 shadow-[0_20px_60px_-20px_rgb(107_33_77_/_0.35)] backdrop-blur-xl">
        <CardHeader>
          <CardTitle className="font-heading text-[26px] font-normal">Create your account</CardTitle>
          <CardDescription>
            {params.name && profileForLabel
              ? `Creating a profile for ${params.name} (${profileForLabel})`
              : "Start your journey with Community Matrimony"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm
            defaultPhone={params.phone}
            defaultName={params.for === "myself" ? params.name : undefined}
            defaultProfileType={profileTypeFor(params.for)}
          />
          <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Already have an account?{" "}
            <OpenLoginModalButton className="font-semibold text-wed-flamingo hover:underline">
              Sign in
            </OpenLoginModalButton>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
