import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="container-page section-space max-w-2xl">
      <Link href="/" className="text-sm font-semibold text-navy underline">
        Back to Social App
      </Link>
      <h1 className="type-h1 mt-8">Terms</h1>
      <p className="type-body mt-4 text-ink-muted">
        These terms are a placeholder while Social App is being built.
      </p>
    </main>
  );
}
