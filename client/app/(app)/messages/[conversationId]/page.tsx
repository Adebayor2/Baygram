"use client";

import { useParams } from "next/navigation";
import { ConversationChatLayout } from "@/components/messages/ConversationChatLayout";

export default function ConversationPage() {
  const params = useParams<{ conversationId: string }>();
  return <ConversationChatLayout conversationId={params.conversationId} />;
}
