"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { createClient } from "@/lib/supabase/client";
import { graphqlRequest } from "@/lib/graphql/client";
import { UnreadNotificationsCountDocument } from "@/lib/graphql/generated/graphql";

type SocketContextValue = {
  socket: Socket | null;
  unreadCount: number;
  setUnreadCount: (count: number) => void;
};

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  unreadCount: 0,
  setUnreadCount: () => undefined,
});

export function useSocket() {
  return useContext(SocketContext).socket;
}

export function useUnreadNotifications() {
  const context = useContext(SocketContext);
  return {
    count: context.unreadCount,
    setCount: context.setUnreadCount,
  };
}

export function useSocketEvent<T>(
  event: string,
  handler: (payload: T) => void,
) {
  const socket = useSocket();
  useEffect(() => {
    if (!socket) return;
    socket.on(event, handler);
    return () => {
      socket.off(event, handler);
    };
  }, [socket, event, handler]);
}

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const queryClient = useQueryClient();

  useEffect(() => {
    let disposed = false;
    let activeSocket: Socket | null = null;
    const supabase = createClient();

    const connect = async (token: string) => {
      if (disposed) return;
      graphqlRequest(UnreadNotificationsCountDocument)
        .then((data) => {
          if (!disposed)
            setUnreadCount(data.unreadNotificationsCount);
        })
        .catch(() => undefined);
      if (activeSocket?.connected) return;
      activeSocket?.disconnect();

      const configuredUrl = process.env.NEXT_PUBLIC_WS_URL;
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      const wsUrl =
        configuredUrl ??
        (apiUrl ? apiUrl.replace(/\/graphql\/?$/, "") : "http://localhost:4000");
      activeSocket = io(wsUrl, {
        auth: { token },
        transports: ["websocket", "polling"],
        withCredentials: true,
      });
      setSocket(activeSocket);

      activeSocket.on("notification:unread", (payload: { count: number }) => {
        setUnreadCount(Math.max(0, payload.count));
      });
      activeSocket.on("notification:new", () => {
        void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      });
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (data.session?.access_token) void connect(data.session.access_token);
    });
    const { data: authSubscription } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (
          (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") &&
          session?.access_token
        )
          void connect(session.access_token);
        if (event === "SIGNED_OUT") {
          activeSocket?.disconnect();
          activeSocket = null;
          setSocket(null);
          setUnreadCount(0);
        }
      },
    );

    return () => {
      disposed = true;
      authSubscription.subscription.unsubscribe();
      activeSocket?.disconnect();
      setSocket(null);
    };
  }, [queryClient]);

  return (
    <SocketContext.Provider value={{ socket, unreadCount, setUnreadCount }}>
      {children}
    </SocketContext.Provider>
  );
}
