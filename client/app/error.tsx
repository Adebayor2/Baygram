"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui";

export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ice-50 px-4 py-10">
      <section
        aria-labelledby="app-error-title"
        className="w-full max-w-md rounded-xl border border-line bg-white p-8 text-center shadow-md"
      >
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
          <AlertTriangle size={24} aria-hidden="true" />
        </span>
        <p className="mt-5 text-sm font-semibold text-danger" role="alert">
          Something went wrong
        </p>
        <h1 id="app-error-title" className="type-h1 mt-2">
          Let’s try that again
        </h1>
        <p className="type-small mt-3 text-ink-muted">
          This page couldn’t load. Try again, or return to your feed.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={retry}>Try again</Button>
          <Link
            href="/feed"
            className="inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold text-navy hover:bg-ice-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
          >
            Go to feed
          </Link>
        </div>
      </section>
    </main>
  );
}
