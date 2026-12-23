import { useEffect, useRef, useState } from "react";

export function UpdateBanner({ canSave }: { canSave: boolean }) {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState<ServiceWorker | null>(null);
  const requested = useRef(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      location.protocol === "file:" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    const workers = navigator.serviceWorker;
    const controller = new AbortController();
    const { signal } = controller;

    async function register() {
      const registration = await workers.register("/sw.js");
      if (signal.aborted) return;
      function checkWaiting() {
        if (workers.controller) setWaiting(registration.waiting);
      }
      function watchInstall() {
        registration.installing?.addEventListener("statechange", checkWaiting, { signal });
      }
      registration.addEventListener("updatefound", watchInstall, { signal });
      watchInstall();
      checkWaiting();

      workers.addEventListener("controllerchange", () => {
        setWaiting(null);
        if (requested.current) location.reload();
      }, { signal });

      // A Home Screen app can resume without a navigation.
      function checkForUpdate() {
        if (!document.hidden && navigator.onLine) registration.update().catch(console.warn);
      }
      document.addEventListener("visibilitychange", checkForUpdate, { signal });
      window.addEventListener("online", checkForUpdate, { signal });
    }

    void register().catch(console.warn);
    return () => controller.abort();
  }, []);

  if (!canSave || !waiting || waiting === dismissed) return null;

  function update(worker: ServiceWorker) {
    requested.current = true;
    worker.postMessage("SKIP_WAITING");
  }

  return (
    <aside className="update-banner" aria-label="App update">
      <span role="status">Update available</span>
      <button className="bg-blue text-white" onClick={() => update(waiting)}>
        Update now
      </button>
      <button className="text-blue" onClick={() => setDismissed(waiting)}>Later</button>
    </aside>
  );
}
