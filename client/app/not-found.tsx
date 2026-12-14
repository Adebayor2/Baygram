import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-ice-50 px-4 text-center">
      <Link href="/" aria-label="BayGram home">
        <Logo />
      </Link>
      <p className="mt-10 text-sm font-bold uppercase tracking-[0.16em] text-ink-muted">
        404
      </p>
      <h1 className="type-display mt-2">This page isn’t here</h1>
      <p className="type-small mt-3 max-w-sm text-ink-muted">
        The link may be broken, or the page may have moved.
      </p>
      <Link href="/feed" className="mt-6">
        <Button>Back to BayGram</Button>
      </Link>
    </main>
  );
}
