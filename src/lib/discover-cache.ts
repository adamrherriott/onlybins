import type { QueryClient } from "@tanstack/react-query";

/** A confirmed profile vote must not reappear in any cached queue for this user. */
export async function removeVotedBinFromDiscoverCache(
  client: QueryClient,
  userId: string,
  binId: string,
): Promise<void> {
  const queryKey = ["discover-voting", userId];
  await client.cancelQueries({ queryKey });
  client.setQueriesData<{ id: string }[]>({ queryKey }, (rows) =>
    rows?.filter((row) => row.id !== binId),
  );
  void client.invalidateQueries({ queryKey });
}
