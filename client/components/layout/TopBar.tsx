"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Bell, MessageCircle } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Badge } from "@/components/ui";
import { useUnreadNotifications } from "@/components/providers/SocketProvider";
import { UserMenu } from "./UserMenu";
import type { CurrentMeQuery } from "@/lib/graphql/generated/graphql";

type Profile = NonNullable<CurrentMeQuery["me"]>;

export function TopBar({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const { count: unreadCount } = useUnreadNotifications();

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = search.trim();
    if (value) router.push(`/explore?q=${encodeURIComponent(value)}`);
  }

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur md:h-16 md:px-7">
      <div className="xl:hidden">
        <Logo className="text-lg" />
      </div>
      <form
        role="search"
        onSubmit={submitSearch}
        className="hidden w-full max-w-sm xl:block"
      >
        <label htmlFor="topbar-search" className="sr-only">
          Search
        </label>
        <input
          id="topbar-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search people and tags"
          className="h-10 w-full rounded-full border border-line bg-ice-50 px-4 text-sm text-navy outline-none focus:border-navy focus:ring-3 focus:ring-ice-300"
        />
      </form>
      <div className="flex items-center gap-1">
        <Link
          href="/notifications"
          aria-label="Notifications"
          className="relative inline-flex size-11 items-center justify-center rounded-full text-navy hover:bg-ice-100"
        >
          <Bell size={21} aria-hidden="true" />
          {unreadCount > 0 ? (
            <span className="absolute right-0 top-0">
              <Badge count={unreadCount} />
            </span>
          ) : null}
        </Link>
        <Link
          href="/messages"
          aria-label="Messages"
          className="inline-flex size-11 items-center justify-center rounded-full text-navy hover:bg-ice-100"
        >
          <MessageCircle size={21} aria-hidden="true" />
        </Link>
        <div className="xl:hidden">
          <UserMenu profile={profile} compact />
        </div>
      </div>
    </header>
  );
}
