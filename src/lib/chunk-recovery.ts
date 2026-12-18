const recoveryKey = "onlybins:chunk-recovery";
const retryCooldown = 60_000;

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk .+ failed/i.test(
    message,
  );
}

/** Refresh the document once to replace an obsolete route manifest, never in a loop. */
export function recoverStaleChunk(
  error: unknown,
  storage: Pick<Storage, "getItem" | "setItem">,
  reload: () => void,
  now = Date.now(),
): boolean {
  if (!isChunkLoadError(error)) return false;
  try {
    const lastRetry = Number(storage.getItem(recoveryKey));
    if (lastRetry > 0 && now - lastRetry < retryCooldown) return false;
    storage.setItem(recoveryKey, String(now));
  } catch {
    // Without a durable guard, automatic reload could loop. Leave manual recovery available.
    return false;
  }
  reload();
  return true;
}
