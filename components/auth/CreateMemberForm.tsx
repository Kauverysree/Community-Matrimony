"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";

import { register as registerUser } from "@/lib/api/auth";
import { extractApiErrorMessage } from "@/lib/api/client";
import { assignRoleToUser, listRoles, type Role } from "@/lib/api/rbac";
import { createMemberSchema, type CreateMemberFormValues, normalizeMobile } from "@/lib/validators/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const DEFAULT_ROLE = "user";

// This admin page intentionally uses larger, more prominent fields than the
// rest of the site's compact forms - scoped locally here rather than as
// global Input/Select defaults, which previously leaked this sizing into
// every other form on the site.
const FIELD_CLASSNAME = "h-14 rounded-lg border-zinc-300 px-4 text-base";

export function CreateMemberForm() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [rolesError, setRolesError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateMemberFormValues>({
    resolver: zodResolver(createMemberSchema),
    defaultValues: { role: DEFAULT_ROLE },
  });

  useEffect(() => {
    listRoles()
      .then(setRoles)
      .catch((error) => setRolesError(extractApiErrorMessage(error, "Could not load roles")));
  }, []);

  async function onSubmit(values: CreateMemberFormValues) {
    setFormError(null);
    setSuccessMessage(null);
    try {
      const user = await registerUser({
        email: values.email,
        password: values.password,
        phone: values.phone ? normalizeMobile(values.phone) : undefined,
      });

      // Registration always grants the default "user" role; only call the
      // RBAC endpoint when the admin picked something in addition to that.
      if (values.role !== DEFAULT_ROLE) {
        await assignRoleToUser(user.id, values.role);
      }

      setSuccessMessage(`Member account created for ${user.email} with role "${values.role}".`);
      reset({ role: DEFAULT_ROLE, email: "", phone: "", password: "", confirmPassword: "" });
    } catch (error) {
      setFormError(extractApiErrorMessage(error, "Could not create the member account"));
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
      {formError && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {formError}
        </div>
      )}
      {successMessage && (
        <div role="status" className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {successMessage}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="role">Assign Role</Label>
        <Select id="role" className={FIELD_CLASSNAME} {...register("role")}>
          {roles.length === 0 && <option value={DEFAULT_ROLE}>user</option>}
          {roles.map((role) => (
            <option key={role.id} value={role.name}>
              {role.name}
            </option>
          ))}
        </Select>
        {rolesError && <p className="text-xs text-red-600">{rolesError}</p>}
        {errors.role && <p className="text-xs text-red-600">{errors.role.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" placeholder="member@example.com" className={FIELD_CLASSNAME} {...register("email")} />
        {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone">Phone (optional)</Label>
        <Input id="phone" type="tel" placeholder="+91 98765 43210" className={FIELD_CLASSNAME} {...register("phone")} />
        {errors.phone && <p className="text-xs text-red-600">{errors.phone.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Temporary Password</Label>
        <Input id="password" type="password" placeholder="••••••••" className={FIELD_CLASSNAME} {...register("password")} />
        {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="confirmPassword">Confirm Password</Label>
        <Input
          id="confirmPassword"
          type="password"
          placeholder="••••••••"
          className={FIELD_CLASSNAME}
          {...register("confirmPassword")}
        />
        {errors.confirmPassword && <p className="text-xs text-red-600">{errors.confirmPassword.message}</p>}
      </div>

      <Button type="submit" disabled={isSubmitting} className="mt-2 h-14 rounded-lg text-base">
        {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isSubmitting ? "Creating..." : "Create User →"}
      </Button>
    </form>
  );
}
