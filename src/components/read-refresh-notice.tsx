import { Button } from "@/components/ui/button";

/** Only use with existing same-filter read data; do not stand in for a mutation result. */
export function ReadRefreshNotice({
  onRetry,
  fetching,
}: {
  onRetry: () => void;
  fetching: boolean;
}) {
  return (
    <div
      className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm"
      role="status"
    >
      <p className="min-w-0 flex-1">
        Couldn’t refresh these results. Showing the last loaded results.
      </p>
      <Button size="sm" variant="outline" disabled={fetching} onClick={onRetry}>
        {fetching ? "Refreshing…" : "Try again"}
      </Button>
    </div>
  );
}
