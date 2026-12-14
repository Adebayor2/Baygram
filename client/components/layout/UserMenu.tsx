"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Settings, UserRound } from "lucide-react";
import { useState } from "react";
import { Avatar, Button } from "@/components/ui";
import { signOut } from "@/lib/auth/signOut";
import type { CurrentMeQuery } from "@/lib/graphql/generated/graphql";

type Profile = NonNullable<CurrentMeQuery["me"]>;

export function UserMenu({
  profile,
  compact = false,
}: {
  profile: Profile;
  compact?: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  async function logout() {
    await signOut();
    queryClient.clear();
    router.replace("/");
    router.refresh();
  }

  const menu = (
    <div className="border-t border-line p-3">
      <Link
        href={`/${profile.username}`}
        className="flex min-w-0 items-center gap-3 rounded-md p-2 hover:bg-ice-100"
      >
        <Avatar
          name={profile.fullName || profile.username}
          src={profile.avatarUrl ?? undefined}
          size={32}
        />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">
            {profile.fullName || profile.username}
          </span>
          <span className="block truncate text-xs text-ink-muted">
            @{profile.username}
          </span>
        </span>
        <UserRound aria-hidden="true" size={18} />
      </Link>
      <div className="mt-2 flex gap-2">
        <Link
          href={`/${profile.username}`}
          className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-md px-2 text-sm font-medium hover:bg-ice-100"
        >
          <UserRound size={17} aria-hidden="true" /> Profile
        </Link>
        <Link
          href="/settings"
          aria-label="Settings"
          className="inline-flex min-h-10 items-center justify-center rounded-md px-3 hover:bg-ice-100"
        >
          <Settings size={18} aria-hidden="true" />
        </Link>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        fullWidth
        className="mt-1 justify-start"
        onClick={logout}
      >
        <LogOut size={17} aria-hidden="true" /> Log out
      </Button>
    </div>
  );

  if (compact) {
    return (
      <div className="relative">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="rounded-full p-1 hover:bg-ice-100"
        >
          <Avatar
            name={profile.fullName || profile.username}
            src={profile.avatarUrl ?? undefined}
            size={32}
          />
          <span className="sr-only">Account menu for @{profile.username}</span>
        </button>
        {open ? (
          <div className="absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border border-line bg-white shadow-md">
            {menu}
          </div>
        ) : null}
      </div>
    );
  }
  return menu;
}
