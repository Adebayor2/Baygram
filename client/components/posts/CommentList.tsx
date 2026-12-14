"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import Link from "next/link";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  Spinner,
  Textarea,
} from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  AddPostCommentDocument,
  DeletePostCommentDocument,
  PostCommentsDocument,
  PostRepliesDocument,
  type CommentFieldsFragment,
} from "@/lib/graphql/generated/graphql";
import { LinkedText } from "@/components/posts/LinkedText";

type CommentListProps = {
  postId: string;
  postAuthorId: string;
  viewerId: string | null;
  inputRef: RefObject<HTMLTextAreaElement | null>;
};

function CommentComposer({
  body,
  setBody,
  replyTarget,
  isPending,
  inputRef,
  onSubmit,
}: {
  body: string;
  setBody: Dispatch<SetStateAction<string>>;
  replyTarget: CommentFieldsFragment | null;
  isPending: boolean;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-2 border-t border-line pt-4">
      <Textarea
        id="post-comment"
        label={replyTarget ? "Write a reply" : "Add a comment"}
        value={body}
        maxLength={500}
        placeholder={replyTarget ? "Write a reply…" : "Write a comment…"}
        disabled={isPending}
        onChange={(event) => setBody(event.target.value)}
        inputRef={inputRef}
      />
      <div className="flex justify-end">
        <Button
          type="submit"
          size="sm"
          loading={isPending}
          disabled={!body.trim()}
        >
          {replyTarget ? "Reply" : "Post comment"}
        </Button>
      </div>
    </form>
  );
}

function CommentItem({
  comment,
  postId,
  postAuthorId,
  viewerId,
  canReply = true,
  onReply,
  onDelete,
}: {
  comment: CommentFieldsFragment;
  postId: string;
  postAuthorId: string;
  viewerId: string | null;
  canReply?: boolean;
  onReply?: (comment: CommentFieldsFragment) => void;
  onDelete: (commentId: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const canDelete = viewerId === comment.author.id || viewerId === postAuthorId;

  return (
    <article className="flex items-start gap-3 py-3">
      <Link href={`/${comment.author.username}`} className="shrink-0">
        <Avatar
          name={comment.author.fullName || comment.author.username}
          src={comment.author.avatarUrl ?? undefined}
          size={32}
        />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <Link
            href={`/${comment.author.username}`}
            className="font-semibold text-navy hover:underline"
          >
            @{comment.author.username}
          </Link>{" "}
          <LinkedText text={comment.body} />
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
          <time dateTime={comment.createdAt}>
            {new Date(comment.createdAt).toLocaleDateString()}
          </time>
          {canReply ? (
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                onReply?.(comment);
              }}
              className="font-semibold hover:text-navy"
            >
              Reply
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              onClick={() => onDelete(comment.id)}
              className="font-semibold text-danger hover:underline"
            >
              Delete comment
            </button>
          ) : null}
        </div>
        {canReply && comment.repliesCount > 0 ? (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
            className="mt-2 text-xs font-semibold text-navy hover:underline"
          >
            {expanded
              ? "Hide replies"
              : `View ${comment.repliesCount} ${comment.repliesCount === 1 ? "reply" : "replies"}`}
          </button>
        ) : null}
        {expanded ? (
          <RepliesList
            commentId={comment.id}
            postId={postId}
            postAuthorId={postAuthorId}
            viewerId={viewerId}
            onDelete={onDelete}
          />
        ) : null}
      </div>
    </article>
  );
}

function RepliesList({
  commentId,
  postId,
  postAuthorId,
  viewerId,
  onDelete,
}: {
  commentId: string;
  postId: string;
  postAuthorId: string;
  viewerId: string | null;
  onDelete: (commentId: string) => void;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const query = useInfiniteQuery({
    queryKey: ["post-replies", postId, commentId],
    queryFn: async ({ pageParam }) => {
      const result = await graphqlRequest(PostRepliesDocument, {
        commentId,
        first: 20,
        after: pageParam,
      });
      return result.replies;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const replies = query.data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage || isFetchingNextPage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  if (query.isPending) {
    return (
      <div className="mt-2 space-y-2" aria-label="Loading replies">
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        title="Couldn’t load replies"
        description={query.error.message}
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  }

  return (
    <div className="mt-2 border-l-2 border-ice-200 pl-3">
      {replies.map((reply) => (
        <CommentItem
          key={reply.id}
          comment={reply}
          postId={postId}
          postAuthorId={postAuthorId}
          viewerId={viewerId}
          canReply={false}
          onDelete={onDelete}
        />
      ))}
      <div ref={sentinel} aria-hidden="true" />
      {isFetchingNextPage ? <Spinner label="Loading more replies" /> : null}
      {hasNextPage ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => void fetchNextPage()}
        >
          Load more replies
        </Button>
      ) : null}
    </div>
  );
}

export function CommentList({
  postId,
  postAuthorId,
  viewerId,
  inputRef,
}: CommentListProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const [body, setBody] = useState("");
  const [replyTarget, setReplyTarget] = useState<CommentFieldsFragment | null>(
    null,
  );
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const queryKey = ["post-comments", postId] as const;
  const commentsQuery = useInfiniteQuery({
    queryKey,
    queryFn: async ({ pageParam }) => {
      const result = await graphqlRequest(PostCommentsDocument, {
        postId,
        first: 20,
        after: pageParam,
      });
      return result.comments;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = commentsQuery;
  const comments =
    commentsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNextPage || isFetchingNextPage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const addComment = useMutation({
    mutationFn: async ({
      body: commentBody,
      parentId,
    }: {
      body: string;
      parentId: string | null;
    }) => {
      const result = await graphqlRequest(AddPostCommentDocument, {
        postId,
        body: commentBody,
        parentId,
      });
      return result.addComment;
    },
    onSuccess: async (_comment, variables) => {
      if (variables.parentId) {
        setReplyTarget(null);
      }
      setBody("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ["post-replies", postId] }),
        queryClient.invalidateQueries({ queryKey: ["post", postId] }),
      ]);
    },
    onError: (error) => showToast(error.message),
  });

  const deleteComment = useMutation({
    mutationFn: async (commentId: string) => {
      await graphqlRequest(DeletePostCommentDocument, { commentId });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: ["post-replies", postId] }),
        queryClient.invalidateQueries({ queryKey: ["post", postId] }),
      ]);
      showToast("Comment deleted.");
    },
    onError: (error) => showToast(error.message),
  });

  function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;
    addComment.mutate({ body: trimmed, parentId: replyTarget?.id ?? null });
  }

  if (commentsQuery.isPending) {
    return (
      <section aria-label="Loading comments" className="space-y-3 py-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </section>
    );
  }

  return (
    <section aria-label="Comments" className="space-y-2">
      {commentsQuery.isError ? (
        <ErrorState
          title="Couldn’t load comments"
          description={commentsQuery.error.message}
          action={
            <Button onClick={() => void commentsQuery.refetch()}>
              Try again
            </Button>
          }
        />
      ) : comments.length === 0 ? (
        <EmptyState
          title="No comments yet"
          description="Start the conversation."
        />
      ) : (
        <div className="divide-y divide-line">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              postId={postId}
              postAuthorId={postAuthorId}
              viewerId={viewerId}
              onReply={(target) => {
                setReplyTarget(target);
                inputRef.current?.focus();
              }}
              onDelete={(commentId) => deleteComment.mutate(commentId)}
            />
          ))}
        </div>
      )}
      <div ref={sentinel} aria-hidden="true" />
      {isFetchingNextPage ? <Spinner label="Loading more comments" /> : null}
      {hasNextPage ? (
        <Button
          type="button"
          variant="ghost"
          fullWidth
          onClick={() => void fetchNextPage()}
        >
          Load more comments
        </Button>
      ) : null}
      {replyTarget ? (
        <div className="flex items-center justify-between rounded-md bg-ice-50 px-3 py-2 text-sm">
          <span>
            Replying to <strong>@{replyTarget.author.username}</strong>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setReplyTarget(null)}
          >
            Cancel reply
          </Button>
        </div>
      ) : null}
      <CommentComposer
        body={body}
        setBody={setBody}
        replyTarget={replyTarget}
        isPending={addComment.isPending}
        inputRef={inputRef}
        onSubmit={submitComment}
      />
    </section>
  );
}
