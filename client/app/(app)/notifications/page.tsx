"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Avatar, Button, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import {
  useSocketEvent,
  useUnreadNotifications,
} from "@/components/providers/SocketProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  MarkAllNotificationsReadDocument,
  MarkNotificationReadDocument,
  NotificationsDocument,
  type NotificationFieldsFragment,
} from "@/lib/graphql/generated/graphql";

function notificationText(notification: NotificationFieldsFragment) {
  const name = notification.actor.fullName || `@${notification.actor.username}`;
  switch (notification.type) {
    case "LIKE":
      return `${name} liked your post`;
    case "COMMENT":
      return `${name} commented on your post`;
    case "REPLY":
      return `${name} replied to your comment`;
    case "FOLLOW":
      return `${name} started following you`;
    case "FOLLOW_REQUEST":
      return `${name} requested to follow you`;
    case "FOLLOW_ACCEPTED":
      return `${name} accepted your follow request`;
    case "MENTION":
      return `${name} mentioned you`;
    case "MISSED_CALL":
      return `You missed a call from ${name}`;
    default:
      return `${name} sent you an update`;
  }
}

function targetFor(notification: NotificationFieldsFragment) {
  if (notification.post) return `/p/${notification.post.id}`;
  return `/${notification.actor.username}`;
}

export default function NotificationsPage() {
  const [liveIds, setLiveIds] = useState<Set<string>>(new Set());
  const sentinelRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const unread = useUnreadNotifications();
  const notifications = useInfiniteQuery({
    queryKey: ["notifications"],
    queryFn: ({ pageParam }) =>
      graphqlRequest(NotificationsDocument, { first: 20, after: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.notifications.nextCursor ?? undefined,
  });

  useSocketEvent<{ id: string }>("notification:new", (payload) => {
    setLiveIds((current) => new Set(current).add(payload.id));
    void notifications.refetch();
  });

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (
        entries[0]?.isIntersecting &&
        notifications.hasNextPage &&
        !notifications.isFetchingNextPage
      )
        void notifications.fetchNextPage();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [notifications]);

  const markRead = useMutation({
    mutationFn: (id: string) =>
      graphqlRequest(MarkNotificationReadDocument, { id }),
    onSuccess: () => {
      unread.setCount(Math.max(0, unread.count - 1));
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAll = useMutation({
    mutationFn: () =>
      graphqlRequest(MarkAllNotificationsReadDocument),
    onSuccess: () => {
      setLiveIds(new Set());
      unread.setCount(0);
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  if (notifications.isPending) {
    return (
      <section className="mx-auto max-w-2xl space-y-4" aria-label="Loading notifications">
        <Skeleton className="h-12 w-64" />
        {[0, 1, 2].map((item) => (
          <Skeleton key={item} className="h-20 w-full" />
        ))}
      </section>
    );
  }
  if (notifications.isError) {
    return (
      <ErrorState
        title="Couldn’t load notifications"
        description={notifications.error.message}
        action={<Button onClick={() => void notifications.refetch()}>Try again</Button>}
      />
    );
  }

  const items = notifications.data.pages.flatMap(
    (page) => page.notifications.items,
  );
  const newItems = items.filter((item) => !item.readAt);
  const earlierItems = items.filter((item) => item.readAt);

  function NotificationRow({ item }: { item: NotificationFieldsFragment }) {
    return (
      <Link
        href={targetFor(item)}
        onClick={() => {
          setLiveIds((current) => {
            const next = new Set(current);
            next.delete(item.id);
            return next;
          });
          if (!item.readAt) void markRead.mutateAsync(item.id);
        }}
        className={`flex min-h-20 items-center gap-3 rounded-lg border border-line px-4 py-3 ${
          liveIds.has(item.id) || !item.readAt ? "bg-ice-100" : "bg-white"
        } hover:border-navy/30`}
      >
        <Avatar
          name={item.actor.fullName || item.actor.username}
          src={item.actor.avatarUrl ?? undefined}
          size={40}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-5 text-navy">{notificationText(item)}</p>
          <time
            dateTime={item.createdAt}
            className="mt-1 block text-xs text-ink-muted"
          >
            {new Date(item.createdAt).toLocaleString()}
          </time>
        </div>
        {!item.readAt ? (
          <span
            className="size-2.5 shrink-0 rounded-full bg-navy"
            aria-label="Unread"
          />
        ) : null}
      </Link>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="type-h1">Notifications</h1>
        {newItems.length > 0 ? (
          <Button
            type="button"
            variant="secondary"
            loading={markAll.isPending}
            onClick={() => markAll.mutate()}
          >
            Mark all as read
          </Button>
        ) : null}
      </header>
      {items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Likes, comments, follows, and calls will appear here."
        />
      ) : (
        <>
          {newItems.length ? (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-navy">New</h2>
              {newItems.map((item) => (
                <NotificationRow key={item.id} item={item} />
              ))}
            </div>
          ) : null}
          {earlierItems.length ? (
            <div className="space-y-2">
              <h2 className="text-sm font-bold text-navy">Earlier</h2>
              {earlierItems.map((item) => (
                <NotificationRow key={item.id} item={item} />
              ))}
            </div>
          ) : null}
        </>
      )}
      <div ref={sentinelRef} className="h-1" aria-hidden="true" />
    </section>
  );
}
