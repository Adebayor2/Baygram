"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Eye, X } from "lucide-react";
import { Avatar, Modal } from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import { useMe } from "@/lib/hooks/useMe";
import {
  DeleteStoryDocument,
  StoryViewersDocument,
  ViewStoryDocument,
  type StoryFieldsFragment,
} from "@/lib/graphql/generated/graphql";

export function StoryViewer({
  stories,
  onClose,
}: {
  stories: StoryFieldsFragment[];
  onClose: () => void;
}) {
  const me = useMe();
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewersOpen, setViewersOpen] = useState(false);
  const touchStart = useRef<number | null>(null);
  const story = stories[index];

  const viewers = useQuery({
    queryKey: ["story-viewers", story?.id],
    queryFn: () =>
      graphqlRequest(StoryViewersDocument, {
        storyId: story.id,
        first: 20,
        after: null,
      }),
    enabled:
      Boolean(story) &&
      Boolean(viewersOpen) &&
      story.author.id === me.data?.me?.id,
  });

  const viewStory = useMutation({
    mutationFn: (storyId: string) =>
      graphqlRequest(ViewStoryDocument, { storyId }),
  });
  const markStoryViewed = viewStory.mutateAsync;
  const deleteStory = useMutation({
    mutationFn: (storyId: string) =>
      graphqlRequest(DeleteStoryDocument, { storyId }),
  });

  useEffect(() => {
    if (!story) return;
    void markStoryViewed(story.id).catch(() => undefined);
  }, [story, markStoryViewed]);

  useEffect(() => {
    if (!story || paused || viewersOpen) return;
    const duration =
      story.media.type === "VIDEO" && story.media.durationSec
        ? story.media.durationSec * 1000
        : 8000;
    const interval = window.setInterval(() => {
      setProgress((current) => {
        const next = current + 100 / (duration / 50);
        if (next >= 100) {
          if (index < stories.length - 1) setIndex((value) => value + 1);
          else onClose();
          return 0;
        }
        return next;
      });
    }, 50);
    return () => window.clearInterval(interval);
  }, [story, paused, viewersOpen, index, stories.length, onClose]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft") {
        setProgress(0);
        setIndex((value) => Math.max(0, value - 1));
      }
      if (event.key === "ArrowRight") {
        setProgress(0);
        setIndex((value) => Math.min(stories.length - 1, value + 1));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, stories.length]);

  if (!story) return null;
  const own = story.author.id === me.data?.me?.id;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-navy/95"
      role="dialog"
      aria-label="Story viewer"
      onTouchStart={(event) =>
        (touchStart.current = event.touches[0]?.clientY ?? null)
      }
      onTouchEnd={(event) => {
        if (
          touchStart.current !== null &&
          (event.changedTouches[0]?.clientY ?? touchStart.current) -
            touchStart.current >
            80
        )
          onClose();
      }}
    >
      <div
        className="relative h-full max-h-[900px] w-full max-w-[520px] overflow-hidden bg-navy sm:h-[calc(100dvh-32px)] sm:rounded-xl"
        onMouseDown={() => setPaused(true)}
        onMouseUp={() => setPaused(false)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="absolute left-3 right-3 top-3 z-20 flex gap-1">
          {stories.map((item, itemIndex) => (
            <span
              key={item.id}
              className="h-1 flex-1 overflow-hidden rounded-full bg-white/40"
            >
              <span
                className="block h-full bg-white"
                style={{
                  width:
                    itemIndex < index
                      ? "100%"
                      : itemIndex === index
                        ? `${progress}%`
                        : "0%",
                }}
              />
            </span>
          ))}
        </div>
        <header className="absolute left-3 right-3 top-6 z-20 flex items-center gap-3">
          <Avatar
            name={story.author.fullName || story.author.username}
            src={story.author.avatarUrl ?? undefined}
            size={40}
          />
          <div className="min-w-0 flex-1 text-white">
            <p className="truncate text-sm font-bold">
              @{story.author.username}
            </p>
            <time className="text-xs text-white/70" dateTime={story.createdAt}>
              {new Date(story.createdAt).toLocaleTimeString([], {
                hour: "numeric",
                minute: "2-digit",
              })}
            </time>
          </div>
          {own ? (
            <button
              type="button"
              aria-label="Delete story"
              className="flex size-11 items-center justify-center rounded-full text-white hover:bg-white/10"
              onClick={() => {
                void deleteStory.mutateAsync(story.id).then(onClose);
              }}
            >
              <X size={21} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Close story"
              className="flex size-11 items-center justify-center rounded-full text-white hover:bg-white/10"
              onClick={onClose}
            >
              <X size={21} aria-hidden="true" />
            </button>
          )}
        </header>

        {story.media.type === "VIDEO" ? (
          <video
            src={story.media.url}
            autoPlay
            muted
            playsInline
            className="h-full w-full object-contain"
            aria-label="Story video"
          />
        ) : (
          <Image
            src={story.media.url}
            alt={story.caption || "Story"}
            fill
            unoptimized
            sizes="520px"
            className="object-contain"
          />
        )}
        {story.caption ? (
          <p className="absolute bottom-16 left-5 right-5 rounded-md bg-navy/70 px-3 py-2 text-center text-sm text-white">
            {story.caption}
          </p>
        ) : null}
        {own ? (
          <button
            type="button"
            className="absolute bottom-4 left-1/2 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-navy/70 px-4 text-sm font-semibold text-white"
            onClick={() => setViewersOpen(true)}
            aria-label={`${story.viewersCount} viewers`}
          >
            <Eye size={18} aria-hidden="true" />
            {story.viewersCount}
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Previous story"
          className="absolute bottom-20 left-0 top-20 w-1/3"
          onClick={() => {
            setProgress(0);
            setIndex((value) => Math.max(0, value - 1));
          }}
        />
        <button
          type="button"
          aria-label="Next story"
          className="absolute bottom-20 right-0 top-20 w-1/3"
          onClick={() => {
            setProgress(0);
            if (index < stories.length - 1)
              setIndex((value) => value + 1);
            else onClose();
          }}
        />
      </div>

      <Modal
        open={viewersOpen}
        onClose={() => setViewersOpen(false)}
        title="Story viewers"
      >
        {viewers.isPending ? (
          <p className="text-sm text-ink-muted">Loading viewers...</p>
        ) : (
          <div className="space-y-2">
            {viewers.data?.storyViewers.items.map((profile) => (
              <div key={profile.id} className="flex items-center gap-3">
                <Avatar
                  name={profile.fullName || profile.username}
                  src={profile.avatarUrl ?? undefined}
                  size={40}
                />
                <div>
                  <p className="text-sm font-semibold text-navy">
                    {profile.fullName || `@${profile.username}`}
                  </p>
                  <p className="text-xs text-ink-muted">@{profile.username}</p>
                </div>
              </div>
            ))}
            {viewers.data?.storyViewers.items.length === 0 ? (
              <p className="text-sm text-ink-muted">No viewers yet.</p>
            ) : null}
          </div>
        )}
      </Modal>
    </div>
  );
}
