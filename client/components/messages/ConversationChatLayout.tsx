"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { ConversationList } from "@/components/messages/ConversationList";
import { ChatView } from "@/components/messages/ChatView";
import { Skeleton } from "@/components/ui";
import { graphqlRequest } from "@/lib/graphql/client";
import { ConversationsDocument } from "@/lib/graphql/generated/graphql";

export function ConversationChatLayout({
  conversationId,
}: {
  conversationId: string;
}) {
  const conversations = useInfiniteQuery({
    queryKey: ["conversations"],
    queryFn: ({ pageParam }) =>
      graphqlRequest(ConversationsDocument, { first: 30, after: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.conversations.nextCursor ?? undefined,
  });
  const items = conversations.data
    ? conversations.data.pages.flatMap((page) => page.conversations.items)
    : [];

  return (
    <div className="lg:grid lg:h-[calc(100dvh-160px)] lg:min-h-[34rem] lg:grid-cols-[19rem_minmax(0,1fr)] lg:overflow-hidden lg:rounded-lg lg:border lg:border-line">
      <aside className="hidden overflow-y-auto border-r border-line bg-white lg:block">
        <h1 className="flex h-16 items-center border-b border-line px-4 text-lg font-bold text-navy">
          Chats
        </h1>
        {conversations.isPending ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-20 w-full" />
            ))}
          </div>
        ) : (
          <ConversationList conversations={items} activeId={conversationId} />
        )}
      </aside>
      <ChatView conversationId={conversationId} embedded />
    </div>
  );
}
