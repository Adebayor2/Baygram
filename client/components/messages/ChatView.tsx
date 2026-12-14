"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ImagePlus, Phone, RotateCcw, Send, Video } from "lucide-react";
import { Avatar, Button, EmptyState, ErrorState, IconButton, Skeleton } from "@/components/ui";
import { useCall } from "@/components/providers/CallProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { useSocket, useSocketEvent } from "@/components/providers/SocketProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import { uploadToCloudinary } from "@/lib/media/uploadToCloudinary";
import { useMe } from "@/lib/hooks/useMe";
import {
  AvatarUploadSignatureDocument,
  ConversationDocument,
  MarkConversationReadDocument,
  MessagesDocument,
  SendChatMessageDocument,
  type MessageFieldsFragment,
} from "@/lib/graphql/generated/graphql";
import { conversationName } from "./ConversationList";

type LocalMessage = MessageFieldsFragment & {
  status?: "sending" | "sent" | "failed";
};

export function ChatView({
  conversationId,
  embedded = false,
}: {
  conversationId: string;
  embedded?: boolean;
}) {
  const me = useMe();
  const socket = useSocket();
  const { startCall } = useCall();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const endRef = useRef<HTMLDivElement>(null);
  const [body, setBody] = useState("");
  const [optimistic, setOptimistic] = useState<LocalMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const conversation = useQuery({
    queryKey: ["conversation", conversationId],
    queryFn: () =>
      graphqlRequest(ConversationDocument, { id: conversationId }),
  });

  const messages = useInfiniteQuery({
    queryKey: ["messages", conversationId],
    queryFn: ({ pageParam }) =>
      graphqlRequest(MessagesDocument, {
        conversationId,
        first: 30,
        after: pageParam,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) =>
      lastPage.messages.nextCursor ?? undefined,
  });

  useSocketEvent<{ conversationId: string }>("message:new", (payload) => {
    if (payload.conversationId !== conversationId) return;
    void messages.refetch();
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
  });

  useSocketEvent<{ conversationId: string; isTyping: boolean; userId: string }>(
    "typing",
    (payload) => {
      if (payload.conversationId !== conversationId) return;
      setTyping(payload.isTyping);
    },
  );

  useSocketEvent<{ conversationId: string }>("message:read", (payload) => {
    if (payload.conversationId === conversationId)
      void messages.refetch();
  });

  useEffect(() => {
    if (!conversationId) return;
    void graphqlRequest(MarkConversationReadDocument, { conversationId });
    socket?.emit("conversation:read", { conversationId });
  }, [conversationId, socket]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.data, optimistic]);

  const sendMutation = useMutation({
    mutationFn: ({
      clientId,
      body,
      media,
    }: {
      clientId: string;
      body?: string;
      media?: { publicId: string; type: "IMAGE" };
    }) =>
      graphqlRequest(SendChatMessageDocument, {
        input: {
          conversationId,
          body: body || null,
          media: media || null,
          clientId,
        },
      }),
  });

  async function sendMessage(
    text = body,
    media?: { publicId: string; type: "IMAGE" },
  ) {
    const trimmed = text.trim();
    if (!trimmed && !media) return;
    const clientId = crypto.randomUUID();
    const profile = me.data?.me;
    if (!profile) return;
    const local: LocalMessage = {
      id: `local-${clientId}`,
      conversationId,
      sender: {
        id: profile.id,
        username: profile.username,
        fullName: profile.fullName,
        avatarUrl: profile.avatarUrl,
      },
      body: trimmed || null,
      media: media ? { ...media, url: "" } : null,
      createdAt: new Date().toISOString(),
      deleted: false,
      clientId,
      status: "sending",
    };
    setOptimistic((current) => [...current, local]);
    setBody("");
    socket?.emit("typing:stop", { conversationId });
    try {
      const result = await sendMutation.mutateAsync({
        clientId,
        body: trimmed,
        media,
      });
      setOptimistic((current) =>
        current.map((item) =>
          item.clientId === clientId
            ? { ...result.sendMessage, status: "sent" }
            : item,
        ),
      );
      void messages.refetch();
      void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    } catch (error) {
      setOptimistic((current) =>
        current.map((item) =>
          item.clientId === clientId
            ? { ...item, status: "failed" }
            : item,
        ),
      );
      showToast(error instanceof Error ? error.message : "Message failed.");
    }
  }

  async function uploadImage(file: File) {
    if (!file.type.startsWith("image/")) {
      showToast("Choose an image file.");
      return;
    }
    try {
      const signature = await graphqlRequest(AvatarUploadSignatureDocument, {
        kind: "MESSAGE_IMAGE",
      });
      const publicId = await uploadToCloudinary(
        signature.createUploadSignature,
        file,
        () => undefined,
      );
      await sendMessage("", { publicId, type: "IMAGE" });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Image upload failed.");
    }
  }

  function handleTyping(value: string) {
    setBody(value);
    if (!socket) return;
    socket.emit("typing:start", { conversationId });
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      socket.emit("typing:stop", { conversationId });
    }, 1200);
  }

  if (conversation.isPending || messages.isPending) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }
  if (conversation.isError) {
    return (
      <ErrorState
        title="Couldn’t open this conversation"
        description={conversation.error.message}
      />
    );
  }
  const chat = conversation.data.conversation;
  if (!chat) {
    return (
      <EmptyState
        title="Conversation not found"
        description="You may no longer be a member of this chat."
      />
    );
  }

  const name = conversationName(chat, me.data?.me?.id ?? null);
  const otherMember = chat.isGroup
    ? undefined
    : chat.members.find((member) => member.id !== me.data?.me?.id);
  const serverMessages = messages.data
    ? messages.data.pages.flatMap((page) => page.messages.items).reverse()
    : [];
  const localIds = new Set(serverMessages.map((message) => message.clientId));
  const pendingOptimistic = optimistic.filter(
    (message) => !message.clientId || !localIds.has(message.clientId),
  );
  const allMessages = [...serverMessages, ...pendingOptimistic];

  return (
    <section
      className={`flex min-h-[34rem] flex-col bg-white ${
        embedded
          ? "h-[calc(100dvh-64px)] lg:h-full lg:min-h-[34rem]"
          : "h-[calc(100dvh-56px)] md:h-[calc(100dvh-64px)] md:rounded-lg md:border md:border-line"
      }`}
    >
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-3">
        <Link
          href="/messages"
          aria-label="Back to conversations"
          className="inline-flex size-11 items-center justify-center rounded-full text-navy lg:hidden"
        >
          <ArrowLeft size={21} aria-hidden="true" />
        </Link>
        <Avatar name={name} size={40} />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-bold text-navy">{name}</h1>
          {typing ? (
            <p className="text-xs text-ink-muted" aria-live="polite">
              Typing...
            </p>
          ) : null}
        </div>
        {otherMember ? (
          <div className="ml-auto flex items-center gap-1">
            <IconButton
              label={`Start voice call with ${name}`}
              onClick={() =>
                void startCall(otherMember.username, "AUDIO", {
                  username: otherMember.username,
                  fullName: otherMember.fullName ?? undefined,
                  avatarUrl: otherMember.avatarUrl,
                })
              }
            >
              <Phone size={19} aria-hidden="true" />
            </IconButton>
            <IconButton
              label={`Start video call with ${name}`}
              onClick={() =>
                void startCall(otherMember.username, "VIDEO", {
                  username: otherMember.username,
                  fullName: otherMember.fullName ?? undefined,
                  avatarUrl: otherMember.avatarUrl,
                })
              }
            >
              <Video size={19} aria-hidden="true" />
            </IconButton>
          </div>
        ) : null}
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-4" aria-label="Messages">
        {messages.hasNextPage ? (
          <button
            type="button"
            className="mx-auto mb-4 block min-h-11 text-sm font-semibold text-navy"
            onClick={() => void messages.fetchNextPage()}
          >
            Load earlier messages
          </button>
        ) : null}
        {allMessages.length === 0 ? (
          <EmptyState
            title="No messages yet"
            description="Send the first message."
          />
        ) : (
          allMessages.map((message, index) => {
            const own = message.sender.id === me.data?.me?.id;
            const previous = allMessages[index - 1];
            const showDate =
              !previous ||
              new Date(previous.createdAt).toDateString() !==
                new Date(message.createdAt).toDateString();
            return (
              <div key={message.id}>
                {showDate ? (
                  <p className="my-3 text-center text-xs text-ink-muted">
                    {new Date(message.createdAt).toLocaleDateString()}
                  </p>
                ) : null}
                <div className={`mb-2 flex ${own ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[78%] rounded-2xl px-3 py-2 ${
                      own ? "bg-navy text-white" : "bg-ice-100 text-navy"
                    }`}
                  >
                    {message.media?.url ? (
                      <Image
                        src={message.media.url}
                        alt="Shared image"
                        width={360}
                        height={360}
                        unoptimized
                        className="mb-2 max-h-64 w-full rounded-lg object-cover"
                      />
                    ) : null}
                    {message.deleted ? (
                      <p className="text-sm italic opacity-70">Message deleted</p>
                    ) : message.body ? (
                      <p className="break-words text-sm">{message.body}</p>
                    ) : null}
                    {"status" in message && message.status === "failed" ? (
                      <button
                        type="button"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-bold underline"
                        onClick={() => {
                          setOptimistic((current) =>
                            current.filter((item) => item.clientId !== message.clientId),
                          );
                          void sendMessage(message.body || "");
                        }}
                      >
                        <RotateCcw size={13} aria-hidden="true" />
                        Retry
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        className="flex shrink-0 items-end gap-2 border-t border-line p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void sendMessage();
        }}
      >
        <label className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-navy hover:bg-ice-100">
          <span className="sr-only">Add image</span>
          <ImagePlus size={20} aria-hidden="true" />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void uploadImage(file);
            }}
          />
        </label>
        <label className="sr-only" htmlFor="message-body">Message</label>
        <textarea
          id="message-body"
          value={body}
          maxLength={2000}
          rows={1}
          onChange={(event) => handleTyping(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void sendMessage();
            }
          }}
          placeholder="Message..."
          className="max-h-32 min-h-11 flex-1 resize-none rounded-full border border-line px-4 py-3 text-sm text-navy outline-none focus:border-navy"
        />
        <Button
          type="submit"
          size="sm"
          aria-label="Send message"
          disabled={!body.trim()}
          className="size-11 shrink-0 rounded-full px-0"
        >
          <Send size={18} aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
}
