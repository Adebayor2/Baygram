"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Download, X } from "lucide-react";
import { Button, IconButton } from "@/components/ui";
import { useToast } from "@/components/providers/ToastProvider";
import {
  activateWaitingServiceWorker,
  registerServiceWorker,
  subscribeToServiceWorkerUpdates,
} from "@/lib/pwa/registerSW";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isIosDevice() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator &&
      (navigator as Navigator & { standalone?: boolean }).standalone === true)
  );
}

function subscribeToDisplayMode(onChange: () => void) {
  const displayMode = window.matchMedia("(display-mode: standalone)");
  displayMode.addEventListener("change", onChange);
  return () => displayMode.removeEventListener("change", onChange);
}

function getIosInstallAvailability() {
  return isIosDevice() && !isStandalone();
}

function useIosInstallAvailability() {
  return useSyncExternalStore(
    subscribeToDisplayMode,
    getIosInstallAvailability,
    () => false,
  );
}

export function useOnlineStatus() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const updateStatus = () => setOnline(navigator.onLine);
    updateStatus();
    window.addEventListener("online", updateStatus);
    window.addEventListener("offline", updateStatus);
    return () => {
      window.removeEventListener("online", updateStatus);
      window.removeEventListener("offline", updateStatus);
    };
  }, []);

  return online;
}

export function PwaManager() {
  const { showToast } = useToast();
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<InstallPromptEvent | null>(null);
  const [showIosInstructions, setShowIosInstructions] = useState(false);
  const showIosInstall = useIosInstallAvailability();
  const [installDismissed, setInstallDismissed] = useState(false);
  const online = useOnlineStatus();
  const refreshing = useRef(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const unsubscribe = subscribeToServiceWorkerUpdates(() =>
      setUpdateAvailable(true),
    );
    const onControllerChange = () => {
      if (refreshing.current) window.location.reload();
    };
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );
    void registerServiceWorker().catch((error: unknown) => {
      console.error("Service worker registration failed.", error);
      showToast("Offline support couldn’t be started.");
    });
    return () => {
      unsubscribe();
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
    };
  }, [showToast]);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
      setInstallDismissed(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    return () =>
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
  }, []);

  async function promptToInstall() {
    if (!installPrompt) {
      setShowIosInstructions((open) => !open);
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstallPrompt(null);
    } catch (error) {
      console.error("The install prompt could not be opened.", error);
      showToast("BayGram couldn’t be installed right now.");
    }
  }

  function applyUpdate() {
    try {
      refreshing.current = true;
      activateWaitingServiceWorker();
    } catch (error) {
      refreshing.current = false;
      console.error("The service worker update could not be activated.", error);
      showToast("The update couldn’t be applied. Refresh the page to try again.");
    }
  }

  return (
    <>
      {!online ? (
        <div
          role="status"
          className="fixed inset-x-0 top-0 z-[80] bg-navy px-4 py-2 text-center text-sm font-medium text-white"
        >
          You’re offline. Some features may be unavailable.
        </div>
      ) : null}
      {updateAvailable ? (
        <div
          role="status"
          className="fixed inset-x-3 top-3 z-[81] mx-auto flex max-w-lg items-center gap-3 rounded-lg bg-navy px-4 py-3 text-sm font-medium text-white shadow-md"
        >
          <span className="flex-1">New version available. Refresh</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={applyUpdate}
            className="min-h-9"
          >
            Refresh
          </Button>
        </div>
      ) : null}
      {(installPrompt || showIosInstall) && !installDismissed ? (
        <aside className="fixed inset-x-3 bottom-20 z-[40] mx-auto flex max-w-lg flex-col gap-3 rounded-lg border border-line bg-white p-4 shadow-md md:bottom-5">
          <div className="flex items-center gap-3">
            <Download size={20} aria-hidden="true" />
            <p className="flex-1 text-sm font-semibold text-navy">
              Install BayGram for a better app experience.
            </p>
            <IconButton
              label="Dismiss install prompt"
              onClick={() => {
                setInstallDismissed(true);
                setShowIosInstructions(false);
              }}
            >
              <X size={18} aria-hidden="true" />
            </IconButton>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void promptToInstall()}
            className="self-start"
          >
            {installPrompt ? "Install BayGram" : "How to install"}
          </Button>
          {showIosInstructions ? (
            <p className="text-sm text-ink-muted">
              In Safari, tap Share, then choose “Add to Home Screen”.
            </p>
          ) : null}
        </aside>
      ) : null}
    </>
  );
}
