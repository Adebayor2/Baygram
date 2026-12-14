"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Avatar, Modal, Skeleton } from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import { uploadToCloudinary } from "@/lib/media/uploadToCloudinary";
import { useMe } from "@/lib/hooks/useMe";
import { useToast } from "@/components/providers/ToastProvider";
import {
  AvatarUploadSignatureDocument,
  CreateStoryDocument,
  StoriesTrayDocument,
  type StoryFieldsFragment,
  type StoryGroupFieldsFragment,
} from "@/lib/graphql/generated/graphql";
import { StoryViewer } from "./StoryViewer";

export function StoriesTray() {
  const me = useMe();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const tray = useQuery({
    queryKey: ["stories-tray"],
    queryFn: () => graphqlRequest(StoriesTrayDocument),
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [viewerGroup, setViewerGroup] =
    useState<StoryGroupFieldsFragment | null>(null);

  const createStory = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose a photo or video.");
      const kind = file.type.startsWith("video/")
        ? "STORY_VIDEO"
        : "STORY_IMAGE";
      const signature = await graphqlRequest(AvatarUploadSignatureDocument, {
        kind,
      });
      const publicId = await uploadToCloudinary(
        signature.createUploadSignature,
        file,
        () => undefined,
      );
      return graphqlRequest(CreateStoryDocument, {
        media: {
          publicId,
          type: file.type.startsWith("video/") ? "VIDEO" : "IMAGE",
        },
        caption: caption.trim() || null,
      });
    },
    onSuccess: () => {
      setCreateOpen(false);
      setFile(null);
      setCaption("");
      showToast("Story added.");
      void queryClient.invalidateQueries({ queryKey: ["stories-tray"] });
    },
    onError: (error) => showToast(error.message),
  });

  if (tray.isPending) {
    return (
      <div className="flex gap-3 overflow-x-auto pb-2">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} className="size-16 shrink-0 rounded-full" />
        ))}
      </div>
    );
  }

  const groups = tray.data?.storiesTray ?? [];
  const ownId = me.data?.me?.id;
  const sorted = [...groups].sort((left, right) =>
    left.author.id === ownId ? -1 : right.author.id === ownId ? 1 : 0,
  );
  const ownGroup = sorted.find((group) => group.author.id === ownId);

  return (
    <>
      <nav
        aria-label="Stories"
        className="flex gap-3 overflow-x-auto border-b border-line pb-4"
      >
        <button
          type="button"
          onClick={() =>
            ownGroup ? setViewerGroup(ownGroup) : setCreateOpen(true)
          }
          className="group flex w-16 shrink-0 flex-col items-center gap-1.5"
        >
          <span className="relative">
            <Avatar
              name={me.data?.me?.fullName || me.data?.me?.username || "You"}
              src={me.data?.me?.avatarUrl ?? undefined}
              size={56}
              className="border-2 border-white ring-2 ring-line"
            />
            <span className="absolute bottom-0 right-0 flex size-5 items-center justify-center rounded-full bg-navy text-white ring-2 ring-white">
              <Plus size={13} aria-hidden="true" />
            </span>
          </span>
          <span className="w-full truncate text-xs font-semibold text-navy">
            Your story
          </span>
        </button>
        {sorted.filter((group) => group.author.id !== ownId).map((group) => (
          <button
            key={group.author.id}
            type="button"
            onClick={() => setViewerGroup(group)}
            className="flex w-16 shrink-0 flex-col items-center gap-1.5"
          >
            <Avatar
              name={group.author.fullName || group.author.username}
              src={group.author.avatarUrl ?? undefined}
              size={56}
              className={
                group.hasUnseen
                  ? "ring-2 ring-navy ring-offset-2 ring-offset-ice-50"
                  : "ring-2 ring-line ring-offset-2 ring-offset-ice-50"
              }
            />
            <span className="w-full truncate text-xs text-navy">
              {group.author.username}
            </span>
          </button>
        ))}
      </nav>

      {viewerGroup ? (
        <StoryViewer
          stories={viewerGroup.stories as StoryFieldsFragment[]}
          onClose={() => setViewerGroup(null)}
        />
      ) : null}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create story"
      >
        {preview ? (
          <div className="relative mb-4 overflow-hidden rounded-lg bg-navy">
            {file?.type.startsWith("video/") ? (
              <video
                src={preview}
                controls
                className="max-h-96 w-full"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={preview}
                alt="Story preview"
                className="max-h-96 w-full object-contain"
              />
            )}
          </div>
        ) : null}
        <label
          htmlFor="story-file"
          className="flex min-h-24 cursor-pointer items-center justify-center rounded-lg border border-dashed border-line text-sm font-semibold text-navy"
        >
          Choose photo or video
        </label>
        <input
          id="story-file"
          type="file"
          accept="image/*,video/*"
          className="sr-only"
          onChange={(event) => {
            const nextFile = event.target.files?.[0] ?? null;
            setFile(nextFile);
            setPreview((current) => {
              if (current) URL.revokeObjectURL(current);
              return nextFile ? URL.createObjectURL(nextFile) : null;
            });
          }}
        />
        <label
          htmlFor="story-caption"
          className="mt-4 block text-sm font-semibold text-navy"
        >
          Caption
        </label>
        <input
          id="story-caption"
          value={caption}
          maxLength={220}
          onChange={(event) => setCaption(event.target.value)}
          className="mt-1 h-12 w-full rounded-md border border-line px-3 text-sm text-navy"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className="min-h-11 rounded-md px-4 text-sm font-semibold text-navy"
            onClick={() => setCreateOpen(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!file || createStory.isPending}
            className="min-h-11 rounded-md bg-navy px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() => createStory.mutate()}
          >
            Share story
          </button>
        </div>
      </Modal>
    </>
  );
}
