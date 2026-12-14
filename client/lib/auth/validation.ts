import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address.");
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters with a letter and a number.")
  .regex(/[A-Za-z]/, "Use at least 8 characters with a letter and a number.")
  .regex(/[0-9]/, "Use at least 8 characters with a letter and a number.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});
export type SignupValues = z.infer<typeof signupSchema>;

export const emailFormSchema = z.object({ email: emailSchema });
export type EmailValues = z.infer<typeof emailFormSchema>;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9_]{3,20}$/,
    "Use 3 to 20 lowercase letters, numbers, or underscores.",
  )
  .refine(
    (value) =>
      !new Set([
        "admin",
        "support",
        "api",
        "explore",
        "settings",
        "login",
        "logout",
        "me",
        "help",
        "root",
        "www",
        "messages",
        "notifications",
        "stories",
        "reels",
        "feed",
        "create",
        "onboarding",
        "auth",
        "offline",
        "design",
        "p",
        "static",
        "_next",
      ]).has(value),
    "That username is reserved.",
  );

export const onboardingSchema = z.object({
  username: usernameSchema,
  fullName: z
    .string()
    .trim()
    .max(50, "Full name must be 50 characters or fewer.")
    .optional(),
});
export type OnboardingValues = z.infer<typeof onboardingSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
