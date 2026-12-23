export function keepScreenAwake(page: Document, wakeLock: WakeLock | undefined) {
  if (!wakeLock) return;

  let pending: Promise<WakeLockSentinel | null> | undefined;

  function release() {
    // A request may still be pending when play stops or the tab is hidden.
    void pending?.then((lock) => lock?.release()).catch(() => {});
    pending = undefined;
  }

  const syncVisibility = () => {
    if (page.visibilityState !== "visible") {
      release();
    } else if (!pending) {
      // Power-saving policies can deny a request even on supported devices.
      pending = wakeLock.request("screen").catch(() => null);
    }
  };

  syncVisibility();
  page.addEventListener("visibilitychange", syncVisibility);
  return () => {
    page.removeEventListener("visibilitychange", syncVisibility);
    release();
  };
}
