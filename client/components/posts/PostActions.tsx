"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Bookmark, Heart, MessageCircle, Share2, Trash2 } from "lucide-react";
import { Button, IconButton, Modal } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  DeletePostDocument,
  LikePostDocument,
  SavePostDocument,
  UnlikePostDocument,
  UnsavePostDocument,
  type PostDetailQuery,
  type PostFieldsFragment,
} from "@/lib/graphql/generated/graphql";

type CacheContext = { previous: PostDetailQuery | undefined };

export function PostActions({
  post,
  viewerId,
  onFocusComment,
}: {
  post: PostFieldsFragment;
  viewerId: string | null;
  onFocusComment: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const queryClient = useQueryClient();
  const router = useRouter();
  const { showToast } = useToast();
  const queryKey = ["post", post.id] as const;

  const likeMutation = useMutation<
    PostFieldsFragment,
    Error,
    void,
    CacheContext
  >({
    mutationFn: async () => {
      if (post.viewerHasLiked) {
        const result = await graphqlRequest(UnlikePostDocument, {
          postId: post.id,
        });
        return result.unlikePost;
      }
      const result = await graphqlRequest(LikePostDocument, {
        postId: post.id,
      });
      return result.likePost;
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<PostDetailQuery>(queryKey);
      queryClient.setQueryData<PostDetailQuery>(queryKey, (current) =>
        current?.post
          ? {
              ...current,
              post: {
                ...current.post,
                viewerHasLiked: !current.post.viewerHasLiked,
                likesCount: Math.max(
                  0,
                  current.post.likesCount +
                    (current.post.viewerHasLiked ? -1 : 1),
                ),
              },
            }
          : current,
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous)
        queryClient.setQueryData(queryKey, context.previous);
      showToast("We couldn’t update your like. Please try again.");
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<PostDetailQuery>(queryKey, (current) =>
        current ? { ...current, post: updated } : current,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const saveMutation = useMutation<
    PostFieldsFragment,
    Error,
    void,
    CacheContext
  >({
    mutationFn: async () => {
      if (post.viewerHasSaved) {
        const result = await graphqlRequest(UnsavePostDocument, {
          postId: post.id,
        });
        return result.unsavePost;
      }
      const result = await graphqlRequest(SavePostDocument, {
        postId: post.id,
      });
      return result.savePost;
    },
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<PostDetailQuery>(queryKey);
      queryClient.setQueryData<PostDetailQuery>(queryKey, (current) =>
        current?.post
          ? {
              ...current,
              post: {
                ...current.post,
                viewerHasSaved: !current.post.viewerHasSaved,
              },
            }
          : current,
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous)
        queryClient.setQueryData(queryKey, context.previous);
      showToast("We couldn’t update your saved posts. Please try again.");
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<PostDetailQuery>(queryKey, (current) =>
        current ? { ...current, post: updated } : current,
      );
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await graphqlRequest(DeletePostDocument, { postId: post.id });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["profile-posts"] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      showToast("Post deleted.");
      router.push(`/${post.author.username}`);
    },
    onError: (error) => showToast(error.message),
  });

  async function copyPostLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast("Post link copied.");
    } catch (error) {
      showToast(
        error instanceof Error
          ? `Couldn’t copy the link: ${error.message}`
          : "Couldn’t copy the post link.",
      );
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-y border-line py-3">
        <IconButton
          type="button"
          label={`${post.viewerHasLiked ? "Unlike" : "Like"} post`}
          aria-pressed={post.viewerHasLiked}
          aria-label={`${post.viewerHasLiked ? "Unlike" : "Like"} post, ${post.likesCount} ${post.likesCount === 1 ? "like" : "likes"}`}
          disabled={likeMutation.isPending}
          onClick={() => likeMutation.mutate()}
          className={
            post.viewerHasLiked
              ? "text-danger hover:bg-danger-soft"
              : "text-ink-muted"
          }
        >
          <Heart
            size={18}
            aria-hidden="true"
            fill={post.viewerHasLiked ? "currentColor" : "none"}
          />
        </IconButton>
        <Button type="button" variant="ghost" onClick={onFocusComment}>
          <MessageCircle size={18} aria-hidden="true" />
          Comment
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => void copyPostLink()}
        >
          <Share2 size={18} aria-hidden="true" />
          Copy link
        </Button>
        <Button
          type="button"
          variant={post.viewerHasSaved ? "secondary" : "ghost"}
          aria-pressed={post.viewerHasSaved}
          disabled={saveMutation.isPending}
          onClick={() => saveMutation.mutate()}
        >
          <Bookmark
            size={18}
            aria-hidden="true"
            fill={post.viewerHasSaved ? "currentColor" : "none"}
          />
          {post.viewerHasSaved ? "Saved" : "Save"}
        </Button>
        {viewerId === post.author.id ? (
          <Button
            type="button"
            variant="ghost"
            className="ml-auto text-danger"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={18} aria-hidden="true" />
            Delete post
          </Button>
        ) : null}
      </div>
      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this post?"
      >
        <p className="text-sm text-ink-muted">
          The post and its comments will be permanently removed.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            disabled={deleteMutation.isPending}
            onClick={() => setConfirmDelete(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            loading={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate()}
          >
            Confirm delete post
          </Button>
        </div>
      </Modal>
    </>
  );
}
