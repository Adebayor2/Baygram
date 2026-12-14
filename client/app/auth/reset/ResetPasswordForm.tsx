"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Logo } from "@/components/brand/Logo";
import { Button, ErrorState, PasswordInput } from "@/components/ui";
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    mode: "onBlur",
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function submit(values: ResetPasswordValues) {
    setError("");
    const { error: updateError } = await createClient().auth.updateUser({
      password: values.password,
    });
    if (updateError) {
      setError("We couldn’t update your password. Please try again.");
      return;
    }
    router.replace("/feed");
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ice-50 px-4 py-10">
      <section className="w-full max-w-md space-y-6 rounded-lg border border-line bg-white p-6 shadow-sm sm:p-8">
        <Logo />
        <div>
          <h1 className="type-h1">Choose a new password</h1>
          <p className="type-small mt-2 text-ink-muted">
            Use at least 8 characters, including a letter and a number.
          </p>
        </div>
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(submit)}
        >
          <fieldset
            disabled={form.formState.isSubmitting}
            className="space-y-4 disabled:opacity-70"
          >
            <PasswordInput
              label="New password"
              autoComplete="new-password"
              required
              {...form.register("password")}
              error={form.formState.errors.password?.message}
            />
            <PasswordInput
              label="Confirm new password"
              autoComplete="new-password"
              required
              {...form.register("confirmPassword")}
              error={form.formState.errors.confirmPassword?.message}
            />
            {error ? (
              <ErrorState title="Password not updated" description={error} />
            ) : null}
            <Button
              type="submit"
              fullWidth
              loading={form.formState.isSubmitting}
            >
              Save new password
            </Button>
          </fieldset>
        </form>
      </section>
    </main>
  );
}
