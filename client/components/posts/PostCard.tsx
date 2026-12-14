"use client";

import { useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart, MessageCircle } from "lucide-react";
import { Avatar, IconButton } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  LikePostDocument,
  UnlikePostDocument,
  type PostFieldsFragment,
} from "@/lib/graphql/generated/graphql";
import { LinkedText } from "./LinkedText";

export function PostCard({ post }: { post: PostFieldsFragment }) {
  const { showToast } = useToast();
  const [liked, setLiked] = useState(post.viewerHasLiked);
  const [likesCount, setLikesCount] = useState(post.likesCount);
  const [pending, setPending] = useState(false);
  const [heartAnimation, setHeartAnimation] = useState(0);
  const heartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const media = post.media[0];

  async function toggleLike(forceLike = false) {
    if (pending) return;
    if (forceLike && liked) return;
    const nextLiked = !liked;
    const previousLiked = liked;
    const previousCount = likesCount;
    setLiked(nextLiked);
    setLikesCount((count) => Math.max(0, count + (nextLiked ? 1 : -1)));
    setPending(true);
    try {
      const result = nextLiked
        ? await graphqlRequest(LikePostDocument, { postId: post.id })
        : await graphqlRequest(UnlikePostDocument, { postId: post.id });
      const updated = "likePost" in result ? result.likePost : result.unlikePost;
      setLiked(updated.viewerHasLiked);
      setLikesCount(updated.likesCount);
    } catch (error) {
      setLiked(previousLiked);
      setLikesCount(previousCount);
      showToast(error instanceof Error ? error.message : "Couldn’t update your like.");
    } finally {
      setPending(false);
    }
  }

  function handleMediaDoubleClick(event: MouseEvent<HTMLDivElement>) {
    if (
      !(event.target instanceof HTMLImageElement) &&
      !(event.target instanceof HTMLVideoElement)
    )
      return;
    event.preventDefault();
    setHeartAnimation((current) => current + 1);
    if (heartTimer.current) clearTimeout(heartTimer.current);
    heartTimer.current = setTimeout(() => setHeartAnimation(0), 900);
    void toggleLike(true);
  }

  return (
    <article className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
      <header className="flex items-center gap-3 p-4">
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
        <time className="text-xs text-ink-muted" dateTime={post.createdAt}>
          {new Date(post.createdAt).toLocaleDateString()}
        </time>
      </header>
      {media ? (
          <div
            className="relative aspect-square select-none bg-navy"
            role="group"
            aria-label={`Post media by @${post.author.username}; double-click to like`}
            onDoubleClick={handleMediaDoubleClick}
          >
            {media.type === "VIDEO" ? (
              <video
                src={media.url}
                controls
                preload="metadata"
                className="h-full w-full object-contain"
                aria-label={`Post video by @${post.author.username}`}
              />
            ) : (
              <Image
                src={media.url}
                alt={`Post image by @${post.author.username}`}
                fill
                unoptimized
                sizes="(max-width: 768px) 100vw, 672px"
                className="object-contain"
              />
            )}
            {heartAnimation > 0 ? (
              <Heart
                key={heartAnimation}
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 fill-danger text-danger heart-pop"
              />
            ) : null}
          </div>
      ) : null}
      {post.caption ? (
        <div className="px-4 pt-4 text-sm leading-6 text-navy">
          <LinkedText text={post.caption} />
        </div>
      ) : null}
      <div className="flex items-center gap-2 px-3 py-3">
        <IconButton
          type="button"
          label={`${liked ? "Unlike" : "Like"} post`}
          aria-pressed={liked}
          aria-label={`${liked ? "Unlike" : "Like"} post, ${likesCount} ${likesCount === 1 ? "like" : "likes"}`}
          disabled={pending}
          onClick={() => void toggleLike()}
          className={liked ? "text-danger hover:bg-danger-soft" : "text-ink-muted"}
        >
          <Heart size={18} aria-hidden="true" fill={liked ? "currentColor" : "none"} />
        </IconButton>
        <Link
          href={`/p/${post.id}`}
          className="inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm font-semibold text-navy hover:bg-ice-100"
        >
          <MessageCircle size={18} aria-hidden="true" />
          {post.commentsCount} comments
        </Link>
      </div>
    </article>
  );
}
