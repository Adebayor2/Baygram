import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="container-page flex min-h-dvh max-w-xl flex-col items-center justify-center py-16 text-center">
      <div className="mb-5 flex size-16 items-center justify-center rounded-full bg-ice-100 text-2xl font-extrabold text-navy">
        B
      </div>
      <h1 className="type-h1">You’re offline</h1>
      <p className="type-small mt-3 max-w-sm text-ink-muted">
        BayGram couldn’t reach the internet. Check your connection and try
        again.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md bg-navy px-4 text-sm font-semibold text-white hover:bg-navy-hover"
      >
        Try again
      </Link>
    </main>
  );
}
