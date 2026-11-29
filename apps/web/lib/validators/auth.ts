import { z } from "zod";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Indian mobile numbers: 10 digits starting 6-9 (optionally prefixed +91 / 0).
const INDIAN_MOBILE_PATTERN = /^(?:\+91|0)?[6-9][0-9]{9}$/;
export const MINIMUM_REGISTRATION_AGE = 18;

export const loginSchema = z.object({
  identifier: z.string().min(1, "Email or mobile number is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export function isEmailIdentifier(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function isMobileIdentifier(value: string): boolean {
  return INDIAN_MOBILE_PATTERN.test(value.replace(/[\s-]/g, ""));
}

/** Strip spaces/dashes so "+91 98765 43210" is sent as "+919876543210". */
export function normalizeMobile(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function ageOn(today: Date, born: Date): number {
  let age = today.getFullYear() - born.getFullYear();
  const beforeBirthday =
    today.getMonth() < born.getMonth() ||
    (today.getMonth() === born.getMonth() && today.getDate() < born.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export const loginOtpEmailRequestSchema = z.object({
  identifier: z.string().min(1, "Email is required").email("Enter a valid email address"),
});

export type LoginOtpEmailRequestValues = z.infer<typeof loginOtpEmailRequestSchema>;

export const loginOtpPhoneRequestSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Mobile number is required")
    .refine((value) => isMobileIdentifier(value), { message: "Enter a valid 10-digit mobile number" }),
});

export type LoginOtpPhoneRequestValues = z.infer<typeof loginOtpPhoneRequestSchema>;

export const loginOtpVerifySchema = z.object({
  code: z
    .string()
    .min(1, "Enter the code we sent you")
    .regex(/^[0-9]{4,8}$/, "Enter the numeric code we sent you"),
});

export type LoginOtpVerifyValues = z.infer<typeof loginOtpVerifySchema>;

export const PROFILE_TYPE_OPTIONS = [
  { value: "bride", label: "Bride" },
  { value: "groom", label: "Groom" },
] as const;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name").max(150, "Name is too long"),
    profileType: z.enum(["bride", "groom"], {
      required_error: "Select whether this profile is for a bride or a groom",
      invalid_type_error: "Select whether this profile is for a bride or a groom",
    }),
    dateOfBirth: z
      .string()
      .min(1, "Date of birth is required")
      .refine((value) => !Number.isNaN(new Date(value).getTime()), { message: "Enter a valid date" })
      .refine((value) => new Date(value) <= new Date(), { message: "Date of birth cannot be in the future" })
      .refine((value) => ageOn(new Date(), new Date(value)) >= MINIMUM_REGISTRATION_AGE, {
        message: `You must be at least ${MINIMUM_REGISTRATION_AGE} years old to register`,
      }),
    email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .min(1, "Mobile number is required")
      .refine((value) => isMobileIdentifier(value), { message: "Enter a valid 10-digit mobile number" }),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[a-zA-Z]/, "Password must contain at least one letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

const PROFILE_FOR_VALUES = [
  "myself",
  "son",
  "daughter",
  "brother",
  "sister",
  "relative",
  "friend",
  "admin",
] as const;

export const PROFILE_FOR_OPTIONS: { value: (typeof PROFILE_FOR_VALUES)[number]; label: string }[] = [
  { value: "myself", label: "Myself" },
  { value: "son", label: "Son" },
  { value: "daughter", label: "Daughter" },
  { value: "brother", label: "Brother" },
  { value: "sister", label: "Sister" },
  { value: "relative", label: "Relative" },
  { value: "friend", label: "Friend" },
  { value: "admin", label: "Admin" },
];

export const quickInterestSchema = z.object({
  profileFor: z.enum(PROFILE_FOR_VALUES, {
    required_error: "Please select who this profile is for",
  }),
  name: z.string().min(2, "Enter at least 2 characters").trim(),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required")
    .refine((value) => isMobileIdentifier(value), { message: "Enter a valid 10-digit mobile number" }),
});

export type QuickInterestFormValues = z.infer<typeof quickInterestSchema>;

export const createMemberSchema = z
  .object({
    email: z.string().min(1, "Email is required").email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .optional()
      .refine((value) => !value || isMobileIdentifier(value), {
        message: "Enter a valid 10-digit mobile number",
      }),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[a-zA-Z]/, "Password must contain at least one letter")
      .regex(/[0-9]/, "Password must contain at least one number"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    role: z.string().min(1, "Please select a role"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type CreateMemberFormValues = z.infer<typeof createMemberSchema>;
