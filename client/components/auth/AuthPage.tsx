"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Check, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Logo } from "@/components/brand/Logo";
import { Button, Input, PasswordInput, Segmented } from "@/components/ui";
import { fetchMe } from "@/lib/auth/graphql";
import {
  emailFormSchema,
  loginSchema,
  signupSchema,
  type EmailValues,
  type LoginValues,
  type SignupValues,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/client";

type AuthMode = "login" | "signup" | "forgot" | "check-email";

function FormBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      aria-live="polite"
      className="flex items-start gap-2 rounded-md bg-danger-soft p-3 text-sm text-danger"
    >
      <AlertCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function BrandPanel() {
  const [year, setYear] = useState(2026);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() =>
      setYear(new Date().getFullYear()),
    );
    return () => window.cancelAnimationFrame(frame);
  }, []);
  return (
    <section className="relative isolate min-h-[280px] overflow-hidden bg-navy px-6  pb-12 pt-8 text-white lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:px-12 lg:py-10 xl:px-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-[url('/BaySign.jpg')] bg-cover bg-center "
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 bg-navy/70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 top-12 z-10 size-64 rounded-full bg-ice-300/15 sm:size-80 lg:right-[-5rem] lg:top-1/4 lg:size-[28rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 z-10 size-56 rounded-full bg-ice-300/10 lg:bottom-[-10rem] lg:left-[-6rem] lg:size-[24rem]"
      />
      <div className="relative z-20"><Logo light /></div>
      <div className="relative z-20 mt-9 max-w-xl lg:mt-0">
        <h1 className="font-heading text-[2rem] font-extrabold leading-[1.15] tracking-[-0.025em] sm:text-[2.5rem] lg:text-[2.75rem]">
          Share moments.
          <br />
          Stay close.
        </h1>
        <p className="mt-4 max-w-md text-base leading-6 text-ice-200">
          Photos, stories, and conversations with the people who matter.
        </p>
      </div>
      <p className="relative z-20 hidden text-sm text-ice-200 lg:block">
        © {year} BayGram
      </p>
    </section>
  );
}

function PasswordChecklist({ password }: { password: string }) {
  const rules = [
    [password.length >= 8, "At least 8 characters"],
    [/[A-Za-z]/.test(password), "At least one letter"],
    [/[0-9]/.test(password), "At least one number"],
  ] as const;
  return (
    <ul className="mt-2 space-y-1" aria-label="Password requirements">
      {rules.map(([passed, label]) => (
        <li
          key={label}
          className={`flex items-center gap-1.5 text-[13px] ${passed ? "text-success" : "text-ink-muted"}`}
        >
          {passed ? (
            <Check size={15} aria-hidden="true" />
          ) : (
            <span aria-hidden="true" className="inline-block size-[15px]" />
          )}
          {label}
        </li>
      ))}
    </ul>
  );
}

function friendlyLoginError(error: {
  code?: string;
  status?: number;
  message?: string;
}) {
  if (error.code === "email_not_confirmed")
    return "Please confirm your email first.";
  if (
    error.code === "invalid_credentials" ||
    error.code === "invalid_login_credentials" ||
    /invalid login credentials/i.test(error.message ?? "")
  ) {
    return "Email or password is incorrect.";
  }
  if (
    error.status === 429 ||
    error.code === "over_request_rate_limit" ||
    error.code === "too_many_requests"
  ) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  return "We couldn’t sign you in. Check your connection and try again.";
}

function LoginForm({
  email,
  onEmailChange,
  onForgot,
  headingRef,
}: {
  email: string;
  onEmailChange: (value: string) => void;
  onForgot: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const router = useRouter();
  const [banner, setBanner] = useState("");
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: "onBlur",
    defaultValues: { email, password: "" },
  });

  async function submit(values: LoginValues) {
    setBanner("");
    setNeedsConfirmation(false);
    try {
      const { data, error } = await createClient().auth.signInWithPassword(values);
      if (error || !data.session) {
        setBanner(friendlyLoginError(error ?? {}));
        setNeedsConfirmation(error?.code === "email_not_confirmed");
        return;
      }
      try {
        const profile = await fetchMe(data.session.access_token);
        router.replace(profile ? "/feed" : "/onboarding");
      } catch {
        setBanner(
          "You’re signed in, but we couldn’t load your profile. Please try again.",
        );
      }
    } catch {
      setBanner(
        "We couldn’t reach the sign-in service. Check your connection and try again.",
      );
    }
  }

  async function resendConfirmation() {
    const address = form.getValues("email");
    if (!address) return;
    const { error } = await createClient().auth.resend({
      type: "signup",
      email: address,
    });
    setResendMessage(
      error
        ? "We couldn’t resend the email. Try again shortly."
        : "A confirmation email is on its way.",
    );
  }

  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(submit)}>
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="type-h1 outline-none">
          Welcome back
        </h2>
        <p className="type-small mt-1 text-ink-muted">Log in to continue.</p>
      </div>
      <fieldset
        disabled={form.formState.isSubmitting}
        className="space-y-4 disabled:opacity-70"
      >
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          {...form.register("email", {
            onChange: (event: FormEvent<HTMLInputElement>) =>
              onEmailChange(event.currentTarget.value),
          })}
          error={form.formState.errors.email?.message}
        />
        <div>
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            {...form.register("password")}
            error={form.formState.errors.password?.message}
          />
          <button
            type="button"
            onClick={onForgot}
            className="mt-2 min-h-11 w-full text-right text-sm font-semibold text-navy underline-offset-4 hover:underline"
          >
            Forgot password?
          </button>
        </div>
        {banner ? <FormBanner message={banner} /> : null}
        {needsConfirmation ? (
          <div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={resendConfirmation}
            >
              Resend confirmation
            </Button>
            {resendMessage ? (
              <p role="status" className="mt-2 text-sm text-success">
                {resendMessage}
              </p>
            ) : null}
          </div>
        ) : null}
        <Button type="submit" fullWidth loading={form.formState.isSubmitting}>
          Log in
        </Button>
      </fieldset>
    </form>
  );
}

function SignupForm({
  email,
  onEmailChange,
  onCheckEmail,
  onAuthenticated,
  headingRef,
}: {
  email: string;
  onEmailChange: (value: string) => void;
  onCheckEmail: () => void;
  onAuthenticated: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [banner, setBanner] = useState("");
  const form = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    mode: "onBlur",
    defaultValues: { email, password: "" },
  });
  const password = useWatch({ control: form.control, name: "password" }) ?? "";

  async function submit(values: SignupValues) {
    setBanner("");
    try {
      const origin = window.location.origin;
      const { data, error } = await createClient().auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=%2Fonboarding`,
        },
      });
      if (error) {
        if (/already registered|already exists/i.test(error.message)) {
          onCheckEmail();
          return;
        }
        setBanner(
          error.status === 429
            ? "Too many attempts. Please wait a minute and try again."
            : "We couldn’t create your account. Check your connection and try again.",
        );
        return;
      }
      if (data.session) onAuthenticated();
      else onCheckEmail();
    } catch {
      setBanner(
        "We couldn’t reach the sign-up service. Check your connection and try again.",
      );
    }
  }

  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(submit)}>
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="type-h1 outline-none">
          Create your account
        </h2>
        <p className="type-small mt-1 text-ink-muted">
          It takes less than a minute.
        </p>
      </div>
      <fieldset
        disabled={form.formState.isSubmitting}
        className="space-y-4 disabled:opacity-70"
      >
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          {...form.register("email", {
            onChange: (event: FormEvent<HTMLInputElement>) =>
              onEmailChange(event.currentTarget.value),
          })}
          error={form.formState.errors.email?.message}
        />
        <div>
          <PasswordInput
            label="Password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            required
            {...form.register("password")}
            error={form.formState.errors.password?.message}
          />
          <PasswordChecklist password={password} />
        </div>
        {banner ? <FormBanner message={banner} /> : null}
        <Button type="submit" fullWidth loading={form.formState.isSubmitting}>
          Create account
        </Button>
      </fieldset>
    </form>
  );
}

function ForgotPasswordForm({
  email,
  onEmailChange,
  onBack,
  headingRef,
}: {
  email: string;
  onEmailChange: (value: string) => void;
  onBack: () => void;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [sent, setSent] = useState(false);
  const form = useForm<EmailValues>({
    resolver: zodResolver(emailFormSchema),
    mode: "onBlur",
    defaultValues: { email },
  });
  async function submit(values: EmailValues) {
    const redirectTo = `${window.location.origin}/auth/callback?next=%2Fauth%2Freset`;
    await createClient().auth.resetPasswordForEmail(values.email, {
      redirectTo,
    });
    setSent(true);
  }
  if (sent) {
    return (
      <div className="space-y-4">
        <h2 ref={headingRef} tabIndex={-1} className="type-h1 outline-none">
          Check your email
        </h2>
        <p
          role="status"
          className="rounded-md bg-ice-100 p-4 text-sm leading-6 text-navy"
        >
          If an account exists for that email, a reset link is on its way.
        </p>
        <Button type="button" variant="ghost" onClick={onBack}>
          Back to log in
        </Button>
      </div>
    );
  }
  return (
    <form className="space-y-4" noValidate onSubmit={form.handleSubmit(submit)}>
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="type-h1 outline-none">
          Reset your password
        </h2>
        <p className="type-small mt-1 text-ink-muted">
          We’ll email you a link to choose a new password.
        </p>
      </div>
      <fieldset
        disabled={form.formState.isSubmitting}
        className="space-y-4 disabled:opacity-70"
      >
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          required
          {...form.register("email", {
            onChange: (event: FormEvent<HTMLInputElement>) =>
              onEmailChange(event.currentTarget.value),
          })}
          error={form.formState.errors.email?.message}
        />
        <Button type="submit" fullWidth loading={form.formState.isSubmitting}>
          Send reset link
        </Button>
      </fieldset>
      <button
        type="button"
        onClick={onBack}
        className="min-h-11 text-sm font-semibold text-navy underline-offset-4 hover:underline"
      >
        Back to log in
      </button>
    </form>
  );
}

function CheckEmailState({
  email,
  onBack,
}: {
  email: string;
  onBack: () => void;
}) {
  const [cooldown, setCooldown] = useState(60);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(
      () => setCooldown((current) => Math.max(current - 1, 0)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function resend() {
    setCooldown(60);
    const { error } = await createClient().auth.resend({
      type: "signup",
      email,
    });
    setMessage(
      error
        ? "We couldn’t resend the email. Try again shortly."
        : "A confirmation email is on its way.",
    );
  }

  return (
    <div className="space-y-4 text-center">
      <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-ice-100 text-navy">
        <Mail size={26} aria-hidden="true" />
      </span>
      <h2 tabIndex={-1} className="type-h1 outline-none">
        Check your email
      </h2>
      <p className="type-small leading-6 text-ink-muted">
        We sent a confirmation link to{" "}
        <strong className="break-all text-navy">{email}</strong>.
      </p>
      <Button
        type="button"
        variant="secondary"
        fullWidth
        disabled={cooldown > 0}
        onClick={resend}
      >
        {cooldown > 0 ? `Resend email (${cooldown}s)` : "Resend email"}
      </Button>
      {message ? (
        <p role="status" className="text-sm text-success">
          {message}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onBack}
        className="min-h-11 text-sm font-semibold text-navy underline-offset-4 hover:underline"
      >
        Back to log in
      </button>
    </div>
  );
}

export function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [callbackError, setCallbackError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("auth") !== "callback-error") return;
    const frame = window.requestAnimationFrame(() => setCallbackError(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") !== "signup")
      return;
    const frame = window.requestAnimationFrame(() => setMode("signup"));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    headingRef.current?.focus();
  }, [mode]);

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setEmail((current) => current.trim());
    const query = nextMode === "signup" ? "?mode=signup" : "";
    window.history.replaceState(null, "", `/${query}`);
  }

  return (
    <main className="min-h-dvh bg-white">
      <div className="grid min-h-dvh lg:grid-cols-2">
        <BrandPanel />
        <section className="relative z-10 -mt-6 w-full rounded-t-xl bg-white px-4 pb-10 pt-7 sm:px-8 lg:mt-0 lg:flex lg:items-center lg:justify-center lg:rounded-none lg:px-10 lg:py-12">
          <div className="mx-auto w-full max-w-[432px]">
            {mode === "check-email" ? (
              <CheckEmailState
                email={email}
                onBack={() => changeMode("login")}
              />
            ) : (
              <>
                {mode !== "forgot" ? (
                  <Segmented
                    options={["Log in", "Create account"]}
                    value={mode === "signup" ? "Create account" : "Log in"}
                    onChange={(value) =>
                      changeMode(
                        value === "Create account" ? "signup" : "login",
                      )
                    }
                    label="Account access mode"
                  />
                ) : null}
                <div className="mt-7">
                  {callbackError ? (
                    <div className="mb-4">
                      <FormBanner message="That sign-in link is invalid or has expired. Request a new link and try again." />
                    </div>
                  ) : null}
                  {mode === "login" ? (
                    <LoginForm
                      email={email}
                      onEmailChange={setEmail}
                      onForgot={() => changeMode("forgot")}
                      headingRef={headingRef}
                    />
                  ) : null}
                  {mode === "signup" ? (
                    <SignupForm
                      email={email}
                      onEmailChange={setEmail}
                      onCheckEmail={() => changeMode("check-email")}
                      onAuthenticated={() => router.replace("/onboarding")}
                      headingRef={headingRef}
                    />
                  ) : null}
                  {mode === "forgot" ? (
                    <ForgotPasswordForm
                      email={email}
                      onEmailChange={setEmail}
                      onBack={() => changeMode("login")}
                      headingRef={headingRef}
                    />
                  ) : null}
                </div>
                <p className="type-caption mt-8 text-center leading-5 text-ink-muted">
                  By continuing, you agree to our{" "}
                  <Link
                    className="font-semibold text-navy underline-offset-4 hover:underline"
                    href="/terms"
                  >
                    Terms
                  </Link>{" "}
                  and{" "}
                  <Link
                    className="font-semibold text-navy underline-offset-4 hover:underline"
                    href="/privacy"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
