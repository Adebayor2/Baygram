type UpdateListener = () => void;

let registration: ServiceWorkerRegistration | null = null;
let waitingWorker: ServiceWorker | null = null;
const updateListeners = new Set<UpdateListener>();

function notifyUpdateAvailable() {
  for (const listener of updateListeners) listener();
}

export function subscribeToServiceWorkerUpdates(listener: UpdateListener) {
  updateListeners.add(listener);
  return () => {
    updateListeners.delete(listener);
  };
}

export async function registerServiceWorker() {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator))
    return;

  registration = await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
  });
  if (registration.waiting && navigator.serviceWorker.controller) {
    waitingWorker = registration.waiting;
    notifyUpdateAvailable();
  }

  registration.addEventListener("updatefound", () => {
    const installing = registration?.installing;
    if (!installing) return;
    installing.addEventListener("statechange", () => {
      if (
        installing.state === "installed" &&
        navigator.serviceWorker.controller
      ) {
        waitingWorker = installing;
        notifyUpdateAvailable();
      }
    });
  });
}

export function activateWaitingServiceWorker() {
  const worker = registration?.waiting ?? waitingWorker;
  if (!worker) throw new Error("No service worker update is waiting.");
  worker.postMessage({ type: "SKIP_WAITING" });
}
