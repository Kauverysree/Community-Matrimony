import { OpenLoginModalButton } from "@/components/auth/OpenLoginModalButton";
import { RegisterForm } from "@/components/auth/register-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PROFILE_FOR_OPTIONS } from "@/lib/validators/auth";

interface RegisterPageProps {
  searchParams: Promise<{ name?: string; phone?: string; for?: string }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const profileForLabel = PROFILE_FOR_OPTIONS.find((option) => option.value === params.for)?.label;

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16 dark:bg-black">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Create your account</CardTitle>
          <CardDescription>
            {params.name && profileForLabel
              ? `Creating a profile for ${params.name} (${profileForLabel})`
              : "Start your journey with Community Matrimony"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RegisterForm defaultPhone={params.phone} />
          <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
            Already have an account?{" "}
            <OpenLoginModalButton className="font-medium text-accent underline">
              Sign in
            </OpenLoginModalButton>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
