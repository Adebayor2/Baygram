"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { Logo } from "@/components/brand/Logo";
import { Button, Input } from "@/components/ui";
import { graphqlRequest } from "@/lib/auth/graphql";
import {
  onboardingSchema,
  usernameSchema,
  type OnboardingValues,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

type Availability = "idle" | "checking" | "available" | "taken" | "error";

export default function OnboardingForm() {
  const router = useRouter();
  const [availability, setAvailability] = useState<Availability>("idle");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [banner, setBanner] = useState("");
  const form = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    mode: "onBlur",
    defaultValues: { username: "", fullName: "" },
  });
  const username = usernameDraft.trim().toLowerCase();
  const usernameIsValid = usernameSchema.safeParse(username).success;

  useEffect(() => {
    let active = true;
    if (!usernameIsValid) {
      return () => {
        active = false;
      };
    }
    const timeout = window.setTimeout(async () => {
      try {
        const { data } = await createClient().auth.getSession();
        const token = data.session?.access_token;
        if (!token) {
          router.replace("/");
          return;
        }
        const result = await graphqlRequest<{
          profile: { username: string } | null;
        }>(
          token,
          "query CheckUsername($username: String!) { profile(username: $username) { username } }",
          { username },
        );
        if (active) setAvailability(result.profile ? "taken" : "available");
      } catch {
        if (active) setAvailability("error");
      }
    }, 400);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [username, usernameIsValid, router]);

  async function submit(values: OnboardingValues) {
    setBanner("");
    const { data } = await createClient().auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      router.replace("/");
      return;
    }
    try {
      await graphqlRequest(
        token,
        "mutation CreateProfile($username: String!, $fullName: String) { createProfile(username: $username, fullName: $fullName) { id username } }",
        { username: values.username, fullName: values.fullName || null },
      );
      router.replace("/feed");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "We couldn’t save your profile.";
      setBanner(
        /taken|reserved/i.test(message)
          ? "That username is already taken or reserved."
          : "We couldn’t save your profile. Try again.",
      );
      setAvailability("taken");
    }
  }

  const usernameError =
    form.formState.errors.username?.message ??
    (availability === "taken"
      ? "That username is already taken."
      : undefined) ??
    (availability === "error"
      ? "We couldn’t check this username right now."
      : undefined);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ice-50 px-4 py-10">
      <section className="w-full max-w-md rounded-lg border border-line bg-white p-6 shadow-sm sm:p-8">
        <Logo />
        <h1 className="type-h1 mt-8">Choose your username</h1>
        <p className="type-small mt-2 text-ink-muted">
          This is how people will find you.
        </p>
        <form
          className="mt-6 space-y-4"
          noValidate
          onSubmit={form.handleSubmit(submit)}
        >
          <fieldset
            disabled={form.formState.isSubmitting}
            className="space-y-4 disabled:opacity-70"
          >
            <div>
              <Input
                label="Username"
                autoComplete="username"
                placeholder="your_name"
                required
                {...form.register("username", {
                  onChange: (event: FormEvent<HTMLInputElement>) => {
                    const next = event.currentTarget.value.trim().toLowerCase();
                    setUsernameDraft(next);
                    setAvailability(
                      usernameSchema.safeParse(next).success
                        ? "checking"
                        : "idle",
                    );
                  },
                })}
                error={usernameError}
              />
              {!usernameError && availability === "checking" ? (
                <p role="status" className="mt-1 text-[13px] text-ink-muted">
                  Checking availability…
                </p>
              ) : null}
              {!usernameError && availability === "available" ? (
                <p
                  role="status"
                  className="mt-1 flex items-center gap-1 text-[13px] text-success"
                >
                  <Check size={14} aria-hidden="true" />
                  Username is available.
                </p>
              ) : null}
              {usernameError && !form.formState.errors.username ? (
                <p className="sr-only">
                  <CircleAlert aria-hidden="true" />
                  {usernameError}
                </p>
              ) : null}
            </div>
            <Input
              label="Full name"
              autoComplete="name"
              placeholder="Your name (optional)"
              {...form.register("fullName")}
              error={form.formState.errors.fullName?.message}
            />
            {banner ? (
              <p
                role="alert"
                aria-live="polite"
                className="rounded-md bg-danger-soft p-3 text-sm text-danger"
              >
                {banner}
              </p>
            ) : null}
            <Button
              type="submit"
              fullWidth
              loading={form.formState.isSubmitting}
              disabled={availability !== "available"}
            >
              Continue
            </Button>
          </fieldset>
        </form>
      </section>
    </main>
  );
}
