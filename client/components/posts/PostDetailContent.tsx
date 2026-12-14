"use client";

import { useRef } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/ui";
import { CommentList } from "@/components/posts/CommentList";
import { LinkedText } from "@/components/posts/LinkedText";
import { PostActions } from "@/components/posts/PostActions";
import { PostMediaCarousel } from "@/components/posts/PostMediaCarousel";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  CurrentMeDocument,
  LikePostDocument,
  PostDetailDocument,
  type PostDetailQuery,
} from "@/lib/graphql/generated/graphql";
import { useToast } from "@/components/providers/ToastProvider";

export function PostDetailContent({ postId }: { postId: string }) {
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const query = useQuery({
    queryKey: ["post", postId],
    queryFn: () => graphqlRequest(PostDetailDocument, { id: postId }),
    enabled: Boolean(postId),
  });
  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => graphqlRequest(CurrentMeDocument),
  });

  if (query.isPending) {
    return (
      <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(20rem,0.7fr)]">
        <Skeleton className="aspect-square" />
        <div className="space-y-4 p-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-60 w-full" />
        </div>
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        title="We couldn’t load this post"
        description={query.error.message}
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  }

  const post = query.data.post;
  if (!post) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <EmptyState
          title="Post not found"
          description="This post may have been deleted or is not available to you."
          action={
            <Link
              href="/feed"
              className="inline-flex min-h-11 items-center rounded-md bg-navy px-4 font-semibold text-white hover:bg-navy-hover"
            >
              Back to feed
            </Link>
          }
        />
      </div>
    );
  }

  async function likeFromMedia() {
    const current =
      queryClient.getQueryData<PostDetailQuery>(["post", postId])?.post ??
      post;
    if (!current) return;
    if (current.viewerHasLiked) return;
    try {
      const result = await graphqlRequest(LikePostDocument, {
        postId: current.id,
      });
      queryClient.setQueryData<PostDetailQuery>(
        ["post", postId],
        (cached) =>
          cached
            ? { ...cached, post: result.likePost }
            : { post: result.likePost },
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Couldn’t update your like.",
      );
    }
  }

  return (
    <article className="mx-auto grid max-w-5xl overflow-hidden rounded-lg border border-line bg-white md:grid-cols-[minmax(0,1.3fr)_minmax(20rem,0.7fr)]">
      <PostMediaCarousel
        key={post.id}
        post={post}
        onDoubleClickMedia={() => void likeFromMedia()}
      />
      <div className="flex min-h-[30rem] flex-col p-4 sm:p-6">
        <header className="flex items-center gap-3 border-b border-line pb-4">
          <Link href={`/${post.author.username}`} className="shrink-0">
            <Avatar
              name={post.author.fullName || post.author.username}
              src={post.author.avatarUrl ?? undefined}
              size={40}
            />
          </Link>
          <div className="min-w-0 flex-1">
            <Link
              href={`/${post.author.username}`}
              className="block truncate text-sm font-semibold text-navy hover:underline"
            >
              {post.author.fullName || post.author.username}
            </Link>
            <Link
              href={`/${post.author.username}`}
              className="block truncate text-xs text-ink-muted hover:underline"
            >
              @{post.author.username}
            </Link>
          </div>
          <time
            dateTime={post.createdAt}
            className="shrink-0 text-xs text-ink-muted"
          >
            {new Date(post.createdAt).toLocaleDateString()}
          </time>
        </header>

        {post.caption ? (
          <div className="py-4 text-sm leading-6 text-navy">
            <Link
              href={`/${post.author.username}`}
              className="mr-1 font-semibold hover:underline"
            >
              @{post.author.username}
            </Link>
            <LinkedText text={post.caption} />
          </div>
        ) : null}

        <PostActions
          key={`actions-${post.id}`}
          post={post}
          viewerId={meQuery.data?.me?.id ?? null}
          onFocusComment={() => {
            commentInputRef.current?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
            commentInputRef.current?.focus();
          }}
        />

        <div className="mt-2 flex-1">
          <CommentList
            key={`comments-${post.id}`}
            postId={post.id}
            postAuthorId={post.author.id}
            viewerId={meQuery.data?.me?.id ?? null}
            inputRef={commentInputRef}
          />
        </div>
      </div>
    </article>
  );
}
