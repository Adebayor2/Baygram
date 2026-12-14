"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AvatarUploadSignatureDocument,
  CreatePostDocument,
  type MediaKind,
  type MediaType,
} from "@/lib/graphql/generated/graphql";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  uploadToCloudinary,
  type CloudinaryUploadSignature,
} from "@/lib/media/uploadToCloudinary";
import { Button, ErrorState, Textarea } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import {
  MediaPicker,
  type SelectedMedia,
} from "@/components/posts/MediaPicker";

type CreatedMedia = { publicId: string; type: MediaType };

export function CreatePostForm() {
  const [files, setFiles] = useState<SelectedMedia[]>([]);
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState<Map<string, number>>(new Map());
  const [formError, setFormError] = useState("");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const createPost = useMutation({
    mutationFn: async () => {
      if (files.length === 0)
        throw new Error("Add at least one photo or video.");
      const uploaded: CreatedMedia[] = [];

      for (const item of files) {
        const kind: MediaKind =
          item.type === "IMAGE" ? "POST_IMAGE" : "POST_VIDEO";
        const signatureResult = await graphqlRequest(
          AvatarUploadSignatureDocument,
          { kind },
        );
        const signature = signatureResult.createUploadSignature;
        const uploadSignature: CloudinaryUploadSignature = {
          cloudName: signature.cloudName,
          apiKey: signature.apiKey,
          timestamp: signature.timestamp,
          folder: signature.folder,
          signature: signature.signature,
          resourceType: signature.resourceType,
          uploadUrl: signature.uploadUrl,
        };
        const publicId = await uploadToCloudinary(
          uploadSignature,
          item.file,
          (value) => {
            setProgress((current) => new Map(current).set(item.id, value));
          },
        );
        uploaded.push({ publicId, type: item.type });
      }

      const result = await graphqlRequest(CreatePostDocument, {
        input: {
          caption: caption.trim() || null,
          media: uploaded,
        },
      });
      return result.createPost;
    },
    onSuccess: (post) => {
      void queryClient.invalidateQueries({ queryKey: ["profile-posts"] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      showToast("Your post is live.");
      router.push(`/p/${post.id}`);
    },
    onError: (error) => {
      setFormError(error.message);
    },
  });

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setProgress(new Map());
    createPost.mutate();
  }

  return (
    <section className="mx-auto max-w-3xl">
      <header className="mb-5">
        <h1 className="type-h1">Create a post</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Share up to 10 photos or videos with your community.
        </p>
      </header>
      {formError ? (
        <ErrorState
          title="Your post couldn’t be created"
          description={formError}
          action={
            <Button
              type="button"
              variant="ghost"
              onClick={() => setFormError("")}
            >
              Dismiss
            </Button>
          }
        />
      ) : null}
      <form
        onSubmit={submit}
        className="mt-5 grid gap-6 rounded-lg border border-line bg-white p-4 sm:p-6 md:grid-cols-2"
      >
        <MediaPicker
          files={files}
          onChange={setFiles}
          progress={progress}
          disabled={createPost.isPending}
        />
        <div className="flex flex-col gap-5">
          <Textarea
            id="post-caption"
            label="Caption"
            placeholder="Write a caption…"
            value={caption}
            maxLength={2200}
            disabled={createPost.isPending}
            onChange={(event) => setCaption(event.target.value)}
            helper="Add hashtags with # and mention people with @."
          />
          <p
            className="text-right text-sm text-ink-muted"
            aria-live="polite"
            data-testid="caption-counter"
          >
            {caption.length} / 2200
          </p>
          <div className="mt-auto flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={createPost.isPending}
              onClick={() => router.back()}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              loading={createPost.isPending}
              disabled={files.length === 0}
            >
              Share post
            </Button>
          </div>
          {createPost.isPending ? (
            <p className="text-sm text-ink-muted" role="status">
              Uploading your media…
            </p>
          ) : null}
          <Link
            href="/feed"
            className="text-center text-sm font-semibold text-navy underline"
          >
            Back to feed
          </Link>
        </div>
      </form>
    </section>
  );
}
