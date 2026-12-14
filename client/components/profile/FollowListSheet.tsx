"use client";

import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import Link from "next/link";
import {
  Avatar,
  EmptyState,
  ErrorState,
  Sheet,
  Skeleton,
  Spinner,
} from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  ProfileFollowersDocument,
  ProfileFollowingDocument,
  type ProfileListItemFragment,
} from "@/lib/graphql/generated/graphql";

type ListKind = "followers" | "following";

export function FollowListSheet({
  username,
  open,
  onClose,
  initialKind,
}: {
  username: string;
  open: boolean;
  onClose: () => void;
  initialKind: ListKind;
}) {
  const [kind, setKind] = useState<ListKind>(initialKind);
  const sentinel = useRef<HTMLDivElement>(null);
  const followers = useInfiniteQuery({
    queryKey: ["profile-list", username, "followers"],
    queryFn: async ({ pageParam }) => {
      const result = await graphqlRequest(ProfileFollowersDocument, {
        username,
        first: 20,
        after: pageParam,
      });
      return result.followers;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: open && kind === "followers",
  });
  const following = useInfiniteQuery({
    queryKey: ["profile-list", username, "following"],
    queryFn: async ({ pageParam }) => {
      const result = await graphqlRequest(ProfileFollowingDocument, {
        username,
        first: 20,
        after: pageParam,
      });
      return result.following;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: open && kind === "following",
  });
  const query = kind === "followers" ? followers : following;
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const items = (query.data?.pages.flatMap((page) => page.items) ??
    []) as ProfileListItemFragment[];

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !open || !hasNextPage || isFetchingNextPage)
      return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, open]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={kind === "followers" ? "Followers" : "Following"}
    >
      <div className="mb-3 grid grid-cols-2 rounded-md bg-ice-100 p-1">
        {(["followers", "following"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={kind === value}
            onClick={() => setKind(value)}
            className={`min-h-11 rounded px-3 text-sm font-semibold capitalize ${kind === value ? "bg-white text-navy shadow-sm" : "text-ink-muted"}`}
          >
            {value}
          </button>
        ))}
      </div>

      {query.isPending ? (
        <div className="space-y-3 py-2" aria-label="Loading profiles">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : query.isError ? (
        <ErrorState
          title="Couldn’t load this list"
          description={query.error.message}
          action={
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="min-h-11 rounded-md px-4 font-semibold text-navy underline"
            >
              Try again
            </button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState
          title={`No ${kind} yet`}
          description="When people connect with this account, they’ll appear here."
        />
      ) : (
        <div className="max-h-[55dvh] space-y-1 overflow-y-auto">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/${item.username}`}
              onClick={onClose}
              className="flex min-h-14 items-center gap-3 rounded-md px-2 py-2 hover:bg-ice-50 focus-visible:outline-2 focus-visible:outline-navy"
            >
              <Avatar
                name={item.fullName || item.username}
                src={item.avatarUrl ?? undefined}
                size={40}
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-navy">
                  {item.fullName || item.username}
                </span>
                <span className="block truncate text-xs text-ink-muted">
                  @{item.username}
                </span>
              </span>
            </Link>
          ))}
          <div ref={sentinel} aria-hidden="true" />
          {isFetchingNextPage ? <Spinner label="Loading more" /> : null}
          {hasNextPage ? (
            <button
              type="button"
              onClick={() => void fetchNextPage()}
              className="min-h-11 w-full rounded-md text-sm font-semibold text-navy hover:bg-ice-50"
            >
              Load more
            </button>
          ) : null}
        </div>
      )}
    </Sheet>
  );
}
