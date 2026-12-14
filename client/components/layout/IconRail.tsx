"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import type { CurrentMeQuery } from "@/lib/graphql/generated/graphql";
import { primaryNav, secondaryNav } from "./navItems";
import { UserMenu } from "./UserMenu";
import { useUnreadNotifications } from "@/components/providers/SocketProvider";

type Profile = NonNullable<CurrentMeQuery["me"]>;

export function IconRail({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const { count: unreadCount } = useUnreadNotifications();
  const nav = [...primaryNav, ...secondaryNav.slice(0, 3)];
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col items-center border-r border-line bg-white py-5 md:flex xl:hidden">
      <Link
        href="/feed"
        aria-label="BayGram home"
        className="mb-7 flex size-10 items-center justify-center rounded-full bg-navy text-lg font-extrabold text-white"
      >
        B
      </Link>
      <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-2">
        {nav.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={label}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`flex size-12 items-center justify-center rounded-md ${active ? "bg-ice-100 text-navy" : "text-navy hover:bg-ice-50"}`}
            >
              <span className="relative">
                <Icon size={23} aria-hidden="true" />
                {label === "Notifications" && unreadCount > 0 ? (
                  <span className="absolute -right-3 -top-3 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-navy px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : null}
              </span>
            </Link>
          );
        })}
      </nav>
      <UserMenu profile={profile} compact />
    </aside>
  );
}
