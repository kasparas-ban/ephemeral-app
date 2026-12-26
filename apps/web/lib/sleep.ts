/** Resolves after `ms`, or as soon as `signal` aborts. */
export function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }

    const timeoutId = setTimeout(done, ms);

    function done() {
      signal.removeEventListener("abort", done);
      clearTimeout(timeoutId);
      resolve();
    }

    signal.addEventListener("abort", done, { once: true });
  });
}
