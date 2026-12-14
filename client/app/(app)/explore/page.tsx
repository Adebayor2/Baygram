"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { Avatar, EmptyState, Skeleton } from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  ExplorePostsDocument,
  SearchHashtagsDocument,
  SearchUsersDocument,
} from "@/lib/graphql/generated/graphql";

export default function ExplorePage() {
  const searchParams = useSearchParams();
  const query = (searchParams.get("q") ?? "").trim();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const explore = useInfiniteQuery({
    queryKey: ["explore"],
    queryFn: ({ pageParam }) =>
      graphqlRequest(ExplorePostsDocument, { first: 20, after: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.explore.nextCursor ?? undefined,
  });
  const users = useQuery({
    queryKey: ["search-users", query],
    queryFn: () =>
      graphqlRequest(SearchUsersDocument, { query, first: 20, after: null }),
    enabled: query.length >= 2,
  });
  const hashtags = useQuery({
    queryKey: ["search-hashtags", query],
    queryFn: () =>
      graphqlRequest(SearchHashtagsDocument, { query, first: 10 }),
    enabled: query.length >= 2,
  });

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && explore.hasNextPage && !explore.isFetchingNextPage)
        void explore.fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [explore]);

  if (query) {
    return (
      <section className="space-y-8">
        <h1 className="type-h1">Search: {query}</h1>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-lg border border-line bg-white p-4">
            <h2 className="type-h2 mb-3">People</h2>
            {users.isPending ? <Skeleton className="h-24 w-full" /> : null}
            {users.data?.searchUsers.items.length === 0 ? (
              <p className="type-small text-ink-muted">No people found.</p>
            ) : null}
            <div className="space-y-2">
              {users.data?.searchUsers.items.map((profile) => (
                <Link
                  key={profile.id}
                  href={`/${profile.username}`}
                  className="flex min-h-14 items-center gap-3 rounded-md px-2 hover:bg-ice-50"
                >
                  <Avatar
                    name={profile.fullName || profile.username}
                    src={profile.avatarUrl ?? undefined}
                    size={40}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-navy">
                      {profile.fullName || `@${profile.username}`}
                    </span>
                    <span className="block text-xs text-ink-muted">@{profile.username}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-line bg-white p-4">
            <h2 className="type-h2 mb-3">Tags</h2>
            {hashtags.isPending ? <Skeleton className="h-24 w-full" /> : null}
            {hashtags.data?.searchHashtags.length === 0 ? (
              <p className="type-small text-ink-muted">No tags found.</p>
            ) : null}
            <div className="space-y-1">
              {hashtags.data?.searchHashtags.map((tag) => (
                <Link
                  key={tag.name}
                  href={`/explore/tags/${encodeURIComponent(tag.name)}`}
                  className="flex min-h-11 items-center justify-between rounded-md px-3 text-navy hover:bg-ice-50"
                >
                  <span className="font-semibold">#{tag.name}</span>
                  <span className="text-xs text-ink-muted">{tag.postsCount} posts</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (explore.isPending) {
    return (
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((item) => (
          <Skeleton key={item} className="aspect-square w-full" />
        ))}
      </section>
    );
  }
  if (!explore.data) return null;

  const posts = explore.data.pages.flatMap((page) => page.explore.items);
  if (posts.length === 0) {
    return (
      <EmptyState
        title="Nothing to explore yet"
        description="New public posts will appear here."
      />
    );
  }

  return (
    <section aria-label="Explore posts">
      <h1 className="type-h1 mb-5">Explore</h1>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {posts.map((post) => {
          const media = post.media[0];
          return (
            <div
              key={post.id}
              className="relative aspect-square overflow-hidden rounded-md bg-navy"
            >
              {media?.type === "VIDEO" ? (
                <video src={media.url} muted preload="metadata" className="pointer-events-none h-full w-full object-cover" />
              ) : media ? (
                <Image
                  src={media.url}
                  alt=""
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 50vw, 33vw"
                  className="pointer-events-none object-cover"
                />
              ) : null}
              <Link
                href={`/p/${post.id}`}
                aria-label={`View ${post.commentsCount} comments on post by @${post.author.username}`}
                className="absolute bottom-2 right-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-navy/90 px-2.5 text-xs font-semibold text-white hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <MessageCircle size={15} aria-hidden="true" />
                {post.commentsCount}
              </Link>
            </div>
          );
        })}
      </div>
      <div ref={sentinelRef} className="h-1" aria-hidden="true" />
    </section>
  );
}
