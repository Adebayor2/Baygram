"use client";

import { useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { PostCard } from "@/components/posts/PostCard";
import { EmptyState, Skeleton } from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import { HashtagPostsDocument } from "@/lib/graphql/generated/graphql";

export default function TagPage() {
  const params = useParams<{ name: string }>();
  const name = decodeURIComponent(params.name);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const posts = useInfiniteQuery({
    queryKey: ["hashtag-posts", name],
    queryFn: ({ pageParam }) =>
      graphqlRequest(HashtagPostsDocument, { name, first: 20, after: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.hashtagPosts.nextCursor ?? undefined,
  });

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && posts.hasNextPage && !posts.isFetchingNextPage)
        void posts.fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [posts]);

  if (posts.isPending) return <Skeleton className="h-64 w-full" />;
  if (!posts.data) return null;
  const items = posts.data.pages.flatMap((page) => page.hashtagPosts.items);

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <h1 className="type-h1">#{name}</h1>
      {items.length === 0 ? (
        <EmptyState
          title="No posts with this tag"
          description="Try another tag or explore the latest public posts."
        />
      ) : (
        items.map((post) => <PostCard key={post.id} post={post} />)
      )}
      <div ref={sentinelRef} className="h-1" aria-hidden="true" />
    </section>
  );
}
