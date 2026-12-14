"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import { graphqlRequest } from "@/lib/graphql/client";
import {
  RegisterPushSubscriptionDocument,
  UnregisterPushSubscriptionDocument,
  VapidPublicKeyDocument,
} from "@/lib/graphql/generated/graphql";

type SupportStatus = "checking" | "available" | "unavailable";

function decodeApplicationServerKey(encoded: string) {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const decoded = atob(padded);
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

function encodeSubscriptionKey(
  subscription: PushSubscription,
  name: PushEncryptionKeyName,
) {
  const key = subscription.getKey(name);
  if (!key) throw new Error("The browser returned an incomplete push key.");
  const bytes = new Uint8Array(key);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function PushToggle() {
  const { showToast } = useToast();
  const [support, setSupport] = useState<SupportStatus>("checking");
  const [unavailableReason, setUnavailableReason] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function checkSupport() {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        setUnavailableReason("Push notifications aren’t supported in this browser.");
        setSupport("unavailable");
        return;
      }

      const registration = await navigator.serviceWorker.getRegistration();
      if (!active) return;
      if (!registration && process.env.NODE_ENV !== "production") {
        setUnavailableReason(
          "Push notifications are available when BayGram is served as a production app.",
        );
        setSupport("unavailable");
        return;
      }
      if (!registration) {
        setUnavailableReason(
          "Offline support isn’t ready yet. Reload the page and try again.",
        );
        setSupport("unavailable");
        return;
      }

      const subscription = await registration.pushManager.getSubscription();
      if (!active) return;
      setEnabled(Boolean(subscription));
      setSupport("available");
    }

    void checkSupport().catch((caught: unknown) => {
      if (!active) return;
      setUnavailableReason(
        caught instanceof Error
          ? caught.message
          : "Push notifications couldn’t be checked.",
      );
      setSupport("unavailable");
    });
    return () => {
      active = false;
    };
  }, []);

  async function enablePush() {
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        throw new Error(
          permission === "denied"
            ? "Push notifications are blocked. Allow them in your browser settings."
            : "Allow notifications to enable push alerts.",
        );
      }
    }

    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration)
      throw new Error("The BayGram service worker isn’t available yet.");

    let subscription = await registration.pushManager.getSubscription();
    let createdSubscription = false;
    if (!subscription) {
      const { vapidPublicKey } = await graphqlRequest(VapidPublicKeyDocument);
      if (!vapidPublicKey)
        throw new Error("Push notifications aren’t configured on the server.");
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeApplicationServerKey(vapidPublicKey),
      });
      createdSubscription = true;
    }

    try {
      const result = await graphqlRequest(RegisterPushSubscriptionDocument, {
        input: {
          endpoint: subscription.endpoint,
          p256dh: encodeSubscriptionKey(subscription, "p256dh"),
          auth: encodeSubscriptionKey(subscription, "auth"),
          userAgent: navigator.userAgent,
        },
      });
      if (!result.registerPushSubscription)
        throw new Error("The push subscription couldn’t be saved.");
    } catch (caught) {
      if (createdSubscription) {
        const removed = await subscription.unsubscribe();
        if (!removed)
          console.error("Could not remove the unregistered push subscription.");
      }
      throw caught;
    }
    setEnabled(true);
    showToast("Push notifications enabled on this device.");
  }

  async function disablePush() {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) {
      setEnabled(false);
      return;
    }

    const result = await graphqlRequest(UnregisterPushSubscriptionDocument, {
      endpoint: subscription.endpoint,
    });
    if (!result.unregisterPushSubscription)
      throw new Error("The push subscription couldn’t be removed from your account.");
    if (!(await subscription.unsubscribe()))
      throw new Error("The browser couldn’t disable this push subscription.");
    setEnabled(false);
    showToast("Push notifications disabled on this device.");
  }

  async function togglePush() {
    setBusy(true);
    setError("");
    try {
      if (enabled) await disablePush();
      else await enablePush();
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Push notification settings couldn’t be updated.";
      setError(message);
      showToast(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="push-settings-heading"
      className="mx-auto max-w-2xl rounded-lg border border-line bg-white p-5 shadow-sm sm:p-8"
    >
      <div className="flex items-start gap-3">
        {enabled ? (
          <Bell size={22} aria-hidden="true" className="mt-0.5 text-navy" />
        ) : (
          <BellOff size={22} aria-hidden="true" className="mt-0.5 text-navy" />
        )}
        <div className="min-w-0 flex-1">
          <h2 id="push-settings-heading" className="type-h2">
            Push notifications
          </h2>
          <p className="type-small mt-2 text-ink-muted">
            Get alerts for new activity when BayGram isn’t open.
          </p>
        </div>
      </div>
      {support === "checking" ? (
        <p role="status" className="mt-4 text-sm text-ink-muted">
          Checking notification support…
        </p>
      ) : support === "unavailable" ? (
        <p className="mt-4 text-sm text-ink-muted">{unavailableReason}</p>
      ) : (
        <div className="mt-4">
          <Button
            type="button"
            variant={enabled ? "secondary" : "primary"}
            disabled={busy}
            loading={busy}
            onClick={() => void togglePush()}
          >
            {enabled ? "Disable push notifications" : "Enable push notifications"}
          </Button>
          <p className="mt-2 text-xs text-ink-muted">
            This setting applies to this device and browser.
          </p>
        </div>
      )}
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </section>
  );
}
