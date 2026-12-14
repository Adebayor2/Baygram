"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, UserRound } from "lucide-react";
import { Avatar } from "@/components/ui";
import { primaryNav } from "./navItems";
import { useUnreadNotifications } from "@/components/providers/SocketProvider";

export function BottomNav({
  username,
  avatarUrl,
}: {
  username: string;
  avatarUrl: string | null;
}) {
  const pathname = usePathname();
  const { count: unreadCount } = useUnreadNotifications();
  const items = [
    ...primaryNav,
    { label: "Notifications", href: "/notifications", icon: Bell },
    { label: "Profile", href: `/${username}`, icon: UserRound },
  ];
  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {items.map(({ href, icon: Icon, label }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={label}
            href={href}
            aria-label={label === "Profile" ? undefined : label}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${active ? "text-navy" : "text-ink-muted"}`}
          >
            {label === "Profile" ? (
              <Avatar
                name={username}
                src={avatarUrl ?? undefined}
                size={24}
                className="pointer-events-none"
              />
            ) : (
              <span className="relative">
                <Icon
                  size={23}
                  strokeWidth={active ? 2.2 : 1.8}
                  aria-hidden="true"
                />
                {label === "Notifications" && unreadCount > 0 ? (
                  <span className="absolute -right-3 -top-2 inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-navy px-1 text-[10px] font-bold text-white">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : null}
              </span>
            )}
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
