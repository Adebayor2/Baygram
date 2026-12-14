"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { Toast } from "@/components/ui";

type ToastContextValue = { showToast: (message: string) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const showToast = useCallback(
    (nextMessage: string) => setMessage(nextMessage),
    [],
  );
  const dismiss = useCallback(() => setMessage(""), []);
  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <Toast message={message} open={Boolean(message)} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider.");
  return context;
}
