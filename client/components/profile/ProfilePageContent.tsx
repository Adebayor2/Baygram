"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowLeft,
  LockKeyhole,
  MessageCircle,
  Phone,
  Settings2,
  Video,
} from "lucide-react";
import {
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
  Spinner,
  IconButton,
} from "@/components/ui";
import { useCall } from "@/components/providers/CallProvider";
import { FollowButton } from "@/components/profile/FollowButton";
import { FollowListSheet } from "@/components/profile/FollowListSheet";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  BlockProfileDocument,
  ProfilePostGridDocument,
  ProfileByUsernameDocument,
  UnblockProfileDocument,
  type ProfileFieldsFragment,
} from "@/lib/graphql/generated/graphql";
import { useToast } from "@/components/providers/ToastProvider";

type ListKind = "followers" | "following";

function ProfileLoading() {
  return (
    <div className="space-y-8" aria-label="Loading profile">
      <Skeleton className="h-52 w-full rounded-lg" />
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}

function ProfileNotFound() {
  return (
    <section className="mx-auto max-w-lg py-16 text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-ice-100 text-navy">
        <ArrowLeft size={24} aria-hidden="true" />
      </div>
      <h1 className="type-h1 mt-5">This page isn’t here</h1>
      <p className="type-small mt-2 text-ink-muted">
        The profile may have been removed or may not be available to you.
      </p>
      <Link
        href="/feed"
        className="mt-6 inline-flex min-h-11 items-center rounded-md bg-navy px-4 font-semibold text-white hover:bg-navy-hover"
      >
        Back to BayGram
      </Link>
    </section>
  );
}

function BlockMenu({ profile }: { profile: ProfileFieldsFragment }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  async function toggleBlock() {
    try {
      const updated = profile.viewerIsBlocking
        ? (
            await graphqlRequest(UnblockProfileDocument, {
              username: profile.username,
            })
          ).unblock
        : (
            await graphqlRequest(BlockProfileDocument, {
              username: profile.username,
            })
          ).block;
      queryClient.setQueryData(["profile", profile.username], {
        profile: updated,
      });
      await queryClient.invalidateQueries({
        queryKey: ["profile", profile.username],
      });
      setConfirmOpen(false);
      setMenuOpen(false);
      showToast(
        profile.viewerIsBlocking
          ? `@${profile.username} was unblocked.`
          : `@${profile.username} was blocked.`,
      );
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : "We couldn’t update this block.",
      );
    }
  }

  return (
    <div className="relative">
      <Button
        type="button"
        variant="secondary"
        size="md"
        aria-expanded={menuOpen}
        aria-label="Profile options"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <Settings2 size={18} aria-hidden="true" />
      </Button>
      {menuOpen ? (
        <div className="absolute right-0 top-full z-20 mt-2 min-w-48 rounded-md border border-line bg-white p-1 shadow-md">
          <button
            type="button"
            className="min-h-11 w-full rounded px-3 text-left text-sm font-medium text-danger hover:bg-danger-soft"
            onClick={() => {
              if (profile.viewerIsBlocking) void toggleBlock();
              else setConfirmOpen(true);
            }}
          >
            {profile.viewerIsBlocking
              ? `Unblock @${profile.username}`
              : `Block @${profile.username}`}
          </button>
        </div>
      ) : null}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={`Block @${profile.username}?`}
      >
        <p className="type-small text-ink-muted">
          They won’t be able to find your profile, and existing follows between
          you will be removed.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setConfirmOpen(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => void toggleBlock()}
          >
            Block
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function ProfileHeader({
  profile,
  onOpenList,
}: {
  profile: ProfileFieldsFragment;
  onOpenList: (kind: ListKind) => void;
}) {
  const { startCall } = useCall();
  const isOwnProfile = profile.viewerFollowStatus === "SELF";
  const canSeeLists =
    !profile.isPrivate ||
    isOwnProfile ||
    profile.viewerFollowStatus === "FOLLOWING";
  const canSeePosts =
    !profile.isPrivate ||
    isOwnProfile ||
    profile.viewerFollowStatus === "FOLLOWING";

  return (
    <section className="rounded-lg border border-line bg-white p-5 shadow-sm sm:p-8">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <Avatar
          name={profile.fullName || profile.username}
          src={profile.avatarUrl ?? undefined}
          size={96}
          className="self-center sm:self-start"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h1 className="type-h1 break-all">@{profile.username}</h1>
            {profile.isPrivate ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-ice-100 px-2.5 py-1 text-xs font-semibold text-navy">
                <LockKeyhole size={14} aria-hidden="true" />
                Private
              </span>
            ) : null}
          </div>
          {profile.fullName ? (
            <p className="mt-1 text-sm font-medium text-ink-muted">
              {profile.fullName}
            </p>
          ) : null}
          <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm sm:justify-start">
            <p>
              <span className="font-bold text-navy">{profile.postsCount}</span>{" "}
              posts
            </p>
            {canSeeLists ? (
              <button
                type="button"
                onClick={() => onOpenList("followers")}
                aria-label={`${profile.followersCount} followers`}
                className="min-h-11 rounded px-1 hover:bg-ice-50 focus-visible:outline-2 focus-visible:outline-navy"
              >
                <span className="font-bold text-navy">
                  {profile.followersCount}
                </span>{" "}
                followers
              </button>
            ) : (
              <p>
                <span className="font-bold text-navy">
                  {profile.followersCount}
                </span>{" "}
                followers
              </p>
            )}
            {canSeeLists ? (
              <button
                type="button"
                onClick={() => onOpenList("following")}
                aria-label={`${profile.followingCount} following`}
                className="min-h-11 rounded px-1 hover:bg-ice-50 focus-visible:outline-2 focus-visible:outline-navy"
              >
                <span className="font-bold text-navy">
                  {profile.followingCount}
                </span>{" "}
                following
              </button>
            ) : (
              <p>
                <span className="font-bold text-navy">
                  {profile.followingCount}
                </span>{" "}
                following
              </p>
            )}
          </div>
          {profile.bio ? (
            <p className="mt-4 whitespace-pre-wrap text-center text-sm text-navy sm:text-left">
              {profile.bio}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap justify-center gap-2 sm:justify-start">
            {isOwnProfile ? (
              <Link
                href="/settings"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-ice-200 px-4 text-sm font-semibold text-navy hover:bg-ice-300"
              >
                Edit profile
              </Link>
            ) : (
              <>
                {!profile.viewerIsBlocking ? (
                  <FollowButton profile={profile} />
                ) : null}
                {!profile.viewerIsBlocking ? (
                  <Link
                    href={`/messages?to=${encodeURIComponent(profile.username)}`}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-ice-200 px-4 text-sm font-semibold text-navy hover:bg-ice-300"
                  >
                    <MessageCircle size={17} aria-hidden="true" />
                    Message
                  </Link>
                ) : null}
                {!profile.viewerIsBlocking ? (
                  <>
                    <IconButton
                      label={`Start voice call with @${profile.username}`}
                      onClick={() =>
                        void startCall(profile.username, "AUDIO", {
                          username: profile.username,
                          fullName: profile.fullName ?? undefined,
                          avatarUrl: profile.avatarUrl,
                        })
                      }
                    >
                      <Phone size={19} aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      label={`Start video call with @${profile.username}`}
                      onClick={() =>
                        void startCall(profile.username, "VIDEO", {
                          username: profile.username,
                          fullName: profile.fullName ?? undefined,
                          avatarUrl: profile.avatarUrl,
                        })
                      }
                    >
                      <Video size={19} aria-hidden="true" />
                    </IconButton>
                  </>
                ) : null}
                <BlockMenu profile={profile} />
              </>
            )}
          </div>
          {!canSeePosts && profile.viewerFollowStatus === "REQUESTED" ? (
            <p className="mt-4 text-center text-sm text-ink-muted sm:text-left">
              Your follow request is waiting for approval.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function PostsGrid({
  profile,
  isVisible,
}: {
  profile: ProfileFieldsFragment;
  isVisible: boolean;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const query = useInfiniteQuery({
    queryKey: ["profile-posts", profile.username],
    queryFn: async ({ pageParam }) => {
      const result = await graphqlRequest(ProfilePostGridDocument, {
        username: profile.username,
        first: 20,
        after: pageParam,
      });
      return result.userPosts;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: isVisible,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = query;
  const posts = query.data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    const node = sentinel.current;
    if (!node || !isVisible || !hasNextPage || isFetchingNextPage) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isVisible]);

  if (!isVisible) {
    return (
      <section className="mt-6 rounded-lg border border-line bg-white px-5">
        <EmptyState
          title="This account is private"
          description="Follow this account and wait for approval to see their posts."
          icon={LockKeyhole}
        />
      </section>
    );
  }
  if (query.isPending) {
    return (
      <section
        className="mt-6 grid grid-cols-3 gap-1"
        aria-label="Loading posts"
      >
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="aspect-square" />
        ))}
      </section>
    );
  }
  if (query.isError) {
    return (
      <section className="mt-6">
        <ErrorState
          title="Couldn’t load posts"
          description={query.error.message}
          action={
            <Button onClick={() => void query.refetch()}>Try again</Button>
          }
        />
      </section>
    );
  }
  if (posts.length === 0) {
    return (
      <section className="mt-6 rounded-lg border border-line bg-white px-5">
        <EmptyState
          title="No posts yet"
          description="When this account shares a post, it will appear here."
        />
      </section>
    );
  }

  return (
    <section className="mt-6">
      <div className="grid grid-cols-3 gap-1 sm:gap-2">
        {posts.map((post) => {
          const firstMedia = post.media[0];
          return (
            <div
              key={post.id}
              className="relative aspect-square overflow-hidden rounded-sm bg-ice-100"
            >
              {firstMedia?.type === "VIDEO" ? (
                <video
                  src={firstMedia.url}
                  muted
                  playsInline
                  preload="metadata"
                  className="pointer-events-none size-full object-cover"
                />
              ) : firstMedia ? (
                <Image
                  src={firstMedia.url}
                  alt={post.caption || `Post by @${profile.username}`}
                  fill
                  unoptimized
                  sizes="(max-width: 640px) 33vw, 220px"
                  className="pointer-events-none object-cover"
                />
              ) : null}
              {post.media.length > 1 ? (
                <span className="absolute right-2 top-2 rounded bg-navy/80 px-2 py-1 text-xs font-semibold text-white">
                  {post.media.length}
                </span>
              ) : null}
              <Link
                href={`/p/${post.id}`}
                aria-label={`View ${post.commentsCount} comments on post by @${profile.username}`}
                className="absolute bottom-2 right-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-navy/90 px-2.5 text-xs font-semibold text-white hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <MessageCircle size={15} aria-hidden="true" />
                {post.commentsCount}
              </Link>
            </div>
          );
        })}
      </div>
      <div ref={sentinel} aria-hidden="true" />
      {isFetchingNextPage ? <Spinner label="Loading more posts" /> : null}
      {hasNextPage ? (
        <Button
          type="button"
          variant="ghost"
          fullWidth
          onClick={() => void fetchNextPage()}
          className="mt-2"
        >
          Load more posts
        </Button>
      ) : null}
    </section>
  );
}

export default function ProfilePageContent() {
  const params = useParams<{ username: string }>();
  const username = params.username;
  const [listKind, setListKind] = useState<ListKind>("followers");
  const [listOpen, setListOpen] = useState(false);
  const query = useQuery({
    queryKey: ["profile", username],
    queryFn: () =>
      graphqlRequest(ProfileByUsernameDocument, {
        username,
      }),
    enabled: Boolean(username),
  });

  if (query.isPending) return <ProfileLoading />;
  if (query.isError) {
    return (
      <ErrorState
        title="We couldn’t load this profile"
        description={query.error.message}
        action={<Button onClick={() => void query.refetch()}>Try again</Button>}
      />
    );
  }
  const profile = query.data.profile;
  if (!profile) return <ProfileNotFound />;
  const canSeePosts =
    !profile.isPrivate ||
    profile.viewerFollowStatus === "SELF" ||
    profile.viewerFollowStatus === "FOLLOWING";

  return (
    <>
      <ProfileHeader
        profile={profile}
        onOpenList={(kind) => {
          setListKind(kind);
          setListOpen(true);
        }}
      />
      <PostsGrid profile={profile} isVisible={canSeePosts} />
      <FollowListSheet
        key={`${listKind}-${listOpen}`}
        username={profile.username}
        open={listOpen}
        initialKind={listKind}
        onClose={() => setListOpen(false)}
      />
    </>
  );
}
