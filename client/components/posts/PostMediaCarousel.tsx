"use client";

import Image from "next/image";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Heart } from "lucide-react";
import { Button } from "@/components/ui";
import type { PostFieldsFragment } from "@/lib/graphql/generated/graphql";

export function PostMediaCarousel({
  post,
  onDoubleClickMedia,
}: {
  post: PostFieldsFragment;
  onDoubleClickMedia?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [heartAnimation, setHeartAnimation] = useState(0);
  const media = post.media[index];
  if (!media) return null;

  return (
    <div
      className="relative flex aspect-square items-center justify-center overflow-hidden bg-navy"
      onDoubleClick={(event) => {
        if (
          !(event.target instanceof HTMLImageElement) &&
          !(event.target instanceof HTMLVideoElement)
        )
          return;
        event.preventDefault();
        if (!onDoubleClickMedia) return;
        setHeartAnimation((current) => current + 1);
        onDoubleClickMedia();
      }}
    >
      {media.type === "VIDEO" ? (
        <video
          src={media.url}
          controls
          playsInline
          preload="metadata"
          className="max-h-full max-w-full"
          aria-label={`Post video ${index + 1} of ${post.media.length}`}
        />
      ) : (
        <Image
          src={media.url}
          alt={`Post image ${index + 1} of ${post.media.length}`}
          fill
          unoptimized
          sizes="(max-width: 768px) 100vw, 640px"
          className="object-contain"
          priority
        />
      )}
      {heartAnimation > 0 ? (
        <Heart
          key={heartAnimation}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 fill-danger text-danger heart-pop"
        />
      ) : null}
      {post.media.length > 1 ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="absolute left-3 top-1/2 -translate-y-1/2"
            aria-label="Previous post media"
            onClick={() =>
              setIndex(
                (current) =>
                  (current - 1 + post.media.length) % post.media.length,
              )
            }
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="absolute right-3 top-1/2 -translate-y-1/2"
            aria-label="Next post media"
            onClick={() =>
              setIndex((current) => (current + 1) % post.media.length)
            }
          >
            <ArrowRight size={18} aria-hidden="true" />
          </Button>
          <span
            className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-navy/80 px-3 py-1 text-xs font-semibold text-white"
            aria-live="polite"
          >
            {index + 1} / {post.media.length}
          </span>
        </>
      ) : null}
    </div>
  );
}
