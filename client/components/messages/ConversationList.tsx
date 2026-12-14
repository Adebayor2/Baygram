"use client";

import Link from "next/link";
import { Avatar, Badge, EmptyState } from "@/components/ui";
import { useMe } from "@/lib/hooks/useMe";
import type { ConversationFieldsFragment } from "@/lib/graphql/generated/graphql";

export function conversationName(
  conversation: ConversationFieldsFragment,
  currentUserId: string | null,
) {
  if (conversation.isGroup) return conversation.title || "Group chat";
  const other = conversation.members.find((member) => member.id !== currentUserId);
  return other?.fullName || (other ? `@${other.username}` : "Conversation");
}

export function ConversationList({
  conversations,
  activeId,
}: {
  conversations: ConversationFieldsFragment[];
  activeId?: string;
}) {
  const me = useMe();

  if (conversations.length === 0) {
    return (
      <EmptyState
        title="No conversations"
        description="Search for someone or create a group to start chatting."
      />
    );
  }

  return (
    <nav aria-label="Conversations" className="divide-y divide-line">
      {conversations.map((conversation) => {
        const other = conversation.members.find(
          (member) => member.id !== me.data?.me?.id,
        );
        const name = conversationName(conversation, me.data?.me?.id ?? null);
        return (
          <Link
            key={conversation.id}
            href={`/messages/${conversation.id}`}
            aria-current={activeId === conversation.id ? "page" : undefined}
            className={`flex min-h-[76px] items-center gap-3 px-3 py-3 transition-colors ${
              activeId === conversation.id
                ? "bg-ice-100"
                : "hover:bg-ice-50"
            }`}
          >
            <Avatar
              name={name}
              src={conversation.isGroup ? undefined : other?.avatarUrl ?? undefined}
              size={40}
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-navy">
                {name}
              </span>
              <span className="mt-1 block truncate text-xs text-ink-muted">
                {conversation.lastMessage?.deleted
                  ? "Message deleted"
                  : conversation.lastMessage?.body || "Media message"}
              </span>
            </span>
            {conversation.unreadCount > 0 ? (
              <Badge count={conversation.unreadCount} />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
