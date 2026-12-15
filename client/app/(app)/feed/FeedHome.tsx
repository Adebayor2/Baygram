"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { PostCard } from "@/components/posts/PostCard";
import { StoriesTray } from "@/components/posts/StoriesTray";
import { Button, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import { HomeFeedDocument } from "@/lib/graphql/generated/graphql";

export default function FeedHome() {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const feed = useInfiniteQuery({
    queryKey: ["home-feed"],
    queryFn: async ({ pageParam }) => {
      const result = await graphqlRequest(HomeFeedDocument, {
        first: 20,
        after: pageParam,
      });
      if (
        !result.homeFeed ||
        !Array.isArray(result.homeFeed.items) ||
        (result.homeFeed.nextCursor !== null &&
          typeof result.homeFeed.nextCursor !== "string")
      ) {
        throw new Error("The API returned an invalid feed response.");
      }
      return result;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.homeFeed.nextCursor ?? undefined,
  });

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && feed.hasNextPage && !feed.isFetchingNextPage)
          void feed.fetchNextPage();
      },
      { rootMargin: "300px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [feed]);

  if (feed.isPending) {
    return (
      <section aria-label="Loading feed" className="mx-auto max-w-2xl space-y-5">
        <StoriesTray />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </section>
    );
  }
  if (feed.isError) {
    return (
      <ErrorState
        title="Couldn’t load your feed"
        description={feed.error.message}
        action={<Button onClick={() => void feed.refetch()}>Try again</Button>}
      />
    );
  }

  const posts = feed.data.pages.flatMap((page) => page.homeFeed.items);
  if (posts.length === 0) {
    return (
      <section className="mx-auto max-w-2xl">
        <StoriesTray />
        <h1 className="type-h1 mb-5">Your feed</h1>
        <EmptyState
          title="Follow people to fill your feed"
          description="Explore BayGram and follow people to see their newest posts here."
          action={
            <Link href="/explore" className="inline-flex min-h-11 items-center rounded-md bg-navy px-4 font-semibold text-white hover:bg-navy-hover">
              Explore BayGram
            </Link>
          }
        />
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5" aria-label="Home feed">
      <StoriesTray />
      <h1 className="type-h1">Your feed</h1>
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      <div ref={sentinelRef} className="h-1" aria-hidden="true" />
      {feed.isFetchingNextPage ? (
        <Skeleton className="h-32 w-full" aria-label="Loading more posts" />
      ) : null}
    </section>
  );
}
