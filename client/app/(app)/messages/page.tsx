"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { ConversationList } from "@/components/messages/ConversationList";
import { Avatar, Button, EmptyState, Modal, Skeleton } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  ConversationsDocument,
  CreateGroupDocument,
  SearchUsersDocument,
  StartConversationDocument,
  type ProfileListItemFragment,
} from "@/lib/graphql/generated/graphql";

export default function MessagesPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [groupTitle, setGroupTitle] = useState("");
  const [selected, setSelected] = useState<ProfileListItemFragment[]>([]);

  const conversations = useInfiniteQuery({
    queryKey: ["conversations"],
    queryFn: ({ pageParam }) =>
      graphqlRequest(ConversationsDocument, { first: 30, after: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.conversations.nextCursor ?? undefined,
  });

  const users = useQuery({
    queryKey: ["message-search", query],
    queryFn: () =>
      graphqlRequest(SearchUsersDocument, { query, first: 20, after: null }),
    enabled: query.trim().length >= 2,
  });

  const directMutation = useMutation({
    mutationFn: (username: string) =>
      graphqlRequest(StartConversationDocument, { username }),
    onSuccess: (data) => {
      setNewChatOpen(false);
      router.push(`/messages/${data.startConversation.id}`);
    },
    onError: (error) => showToast(error.message),
  });

  const groupMutation = useMutation({
    mutationFn: () =>
      graphqlRequest(CreateGroupDocument, {
        title: groupTitle.trim(),
        usernames: selected.map((profile) => profile.username),
      }),
    onSuccess: (data) => {
      setNewChatOpen(false);
      router.push(`/messages/${data.createGroup.id}`);
    },
    onError: (error) => showToast(error.message),
  });

  const items = conversations.data
    ? conversations.data.pages.flatMap((page) => page.conversations.items)
    : [];

  return (
    <div className="grid min-h-[calc(100dvh-56px)] md:min-h-[calc(100dvh-64px)] lg:grid-cols-[22rem_minmax(0,1fr)]">
      <aside className="border-line bg-white lg:border-r">
        <header className="flex h-16 items-center justify-between border-b border-line px-4">
          <h1 className="type-h1">Messages</h1>
          <Button
            type="button"
            size="sm"
            className="size-11 rounded-full px-0"
            aria-label="New chat"
            onClick={() => setNewChatOpen(true)}
          >
            <Plus size={20} aria-hidden="true" />
          </Button>
        </header>
        {conversations.isPending ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-20 w-full" />
            ))}
          </div>
        ) : (
          <ConversationList conversations={items} />
        )}
      </aside>
      <section className="hidden items-center justify-center bg-ice-50 lg:flex">
        <EmptyState
          title="Choose a conversation"
          description="Select a chat or start a new one."
        />
      </section>

      <Modal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="New chat"
      >
        <div className="space-y-4">
          <label htmlFor="chat-search" className="block text-sm font-semibold text-navy">
            Search people
          </label>
          <input
            id="chat-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Type a name or username"
            className="h-12 w-full rounded-md border border-line px-3 text-sm text-navy outline-none focus:border-navy"
          />
          {users.data?.searchUsers.items.map((profile) => {
            const chosen = selected.some((item) => item.id === profile.id);
            return (
              <div key={profile.id} className="flex items-center gap-3">
                <Avatar
                  name={profile.fullName || profile.username}
                  src={profile.avatarUrl ?? undefined}
                  size={40}
                />
                <button
                  type="button"
                  className="min-h-11 min-w-0 flex-1 text-left"
                  onClick={() => {
                    if (chosen) {
                      setSelected((current) =>
                        current.filter((item) => item.id !== profile.id),
                      );
                    } else {
                      setSelected((current) => [...current, profile]);
                    }
                  }}
                >
                  <span className="block text-sm font-semibold text-navy">
                    {profile.fullName || `@${profile.username}`}
                  </span>
                  <span className="text-xs text-ink-muted">
                    @{profile.username}
                  </span>
                </button>
                {chosen ? (
                  <span className="text-xs font-bold text-navy">Selected</span>
                ) : null}
              </div>
            );
          })}
          {selected.length > 0 ? (
            <div className="border-t border-line pt-4">
              <label htmlFor="group-title" className="block text-sm font-semibold text-navy">
                Group title
              </label>
              <input
                id="group-title"
                value={groupTitle}
                onChange={(event) => setGroupTitle(event.target.value)}
                maxLength={50}
                placeholder="Group name"
                className="mt-1 h-12 w-full rounded-md border border-line px-3 text-sm text-navy outline-none focus:border-navy"
              />
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setNewChatOpen(false)}
            >
              Cancel
            </Button>
            {selected.length > 0 ? (
              <Button
                type="button"
                disabled={!groupTitle.trim()}
                loading={groupMutation.isPending}
                onClick={() => groupMutation.mutate()}
              >
                Create group
              </Button>
            ) : users.data?.searchUsers.items[0] ? (
              <Button
                type="button"
                loading={directMutation.isPending}
                onClick={() =>
                  directMutation.mutate(users.data.searchUsers.items[0].username)
                }
              >
                Open chat
              </Button>
            ) : null}
          </div>
        </div>
      </Modal>
    </div>
  );
}
