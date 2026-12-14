"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import type { CurrentMeQuery } from "@/lib/graphql/generated/graphql";
import { primaryNav, secondaryNav } from "./navItems";
import { UserMenu } from "./UserMenu";
import { useUnreadNotifications } from "@/components/providers/SocketProvider";

type Profile = NonNullable<CurrentMeQuery["me"]>;

export function Sidebar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const { count: unreadCount } = useUnreadNotifications();
  const nav = [...primaryNav, ...secondaryNav.slice(0, 3)];
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[244px] flex-col border-r border-line bg-white xl:flex">
      <Link href="/feed" className="px-7 py-7" aria-label="BayGram home">
        <Logo />
      </Link>
      <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3">
        {nav.map(({ href, icon: Icon, label }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={label}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 items-center gap-4 rounded-md px-4 text-[15px] ${active ? "bg-ice-100 font-bold text-navy" : "text-navy hover:bg-ice-50"}`}
            >
              <Icon
                size={23}
                strokeWidth={active ? 2.2 : 1.8}
                aria-hidden="true"
              />
              <span className="flex-1">{label}</span>
              {label === "Notifications" && unreadCount > 0 ? (
                <span className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-navy px-1.5 text-xs font-semibold text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
      <UserMenu profile={profile} />
    </aside>
  );
}
