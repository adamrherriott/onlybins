import "@tanstack/react-start/server-only";
import { submitIndexNow } from "./indexnow.server";
type Entry = { bin_id: string; revision: string };
type Queue = {
  batch: () => Promise<Entry[]>;
  finish: (entries: Entry[], accepted: boolean) => Promise<void>;
};
export async function processIndexNowQueue(
  queue: Queue,
  requestUrl: string,
  submit: typeof submitIndexNow = submitIndexNow,
) {
  const entries = await queue.batch();
  if (!entries.length) return { processed: 0, status: "empty" as const };
  const status = await submit(entries.map(entry => entry.bin_id), requestUrl);
  if (status !== "accepted" && status !== "retry") return { processed: 0, status };
  await queue.finish(entries, status === "accepted");
  return { processed: entries.length, status };
}
