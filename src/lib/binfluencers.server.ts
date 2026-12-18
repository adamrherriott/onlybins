import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { BinboardPeriod } from "./binboard";
import {
  binfluencersWindow,
  previousBinfluencerWeek,
  rankBinfluencers,
  type BinfluencersSort,
  type BinfluencerCandidate,
} from "./binfluencers";
import { avatarPathForUser } from "./avatars";

type Client = SupabaseClient<Database>;
type Aggregate = Omit<BinfluencerCandidate, "avatarPath"> & { avatar: string | null };
type Winner = { username: string; score: number; week: string };
const failure = () => new Error("Could not load Binfluencers. Please try again.");

// Service-only RPCs, pending regeneration of the shared database types.
// The database calculates exact half-points and shares the same aggregate
// with weekly closure; individual voting records never leave the database.
export async function readBinfluencers(
  client: Client,
  period: BinboardPeriod,
  sort: BinfluencersSort,
  now = new Date(),
  options: {
    limit?: number;
    allAccounts?: boolean;
    endBefore?: string;
    allVotesCast?: boolean;
  } = {},
) {
  const window = binfluencersWindow(period, now);
  const { data, error } = await (client as unknown as SupabaseClient).rpc("ob_binfluencer_totals", {
    p_start: window.startAt,
    p_end: options.endBefore ?? window.asOf,
    p_all_votes: options.allVotesCast ?? false,
    p_all_accounts: options.allAccounts ?? false,
  });
  if (error || !Array.isArray(data)) throw failure();
  const candidates: BinfluencerCandidate[] = (data as Aggregate[]).map(({ avatar, ...row }) => {
    const avatarPath = avatarPathForUser(avatar, row.id);
    return { ...row, ...(avatarPath ? { avatarPath } : {}) };
  });
  return rankBinfluencers(candidates, sort, options.limit, options.allAccounts);
}

export async function readWeeklyBinfluencer(
  client: Client,
  completed: boolean,
  now = new Date(),
): Promise<Winner | null> {
  const date = completed ? previousBinfluencerWeek(now) : now;
  const week = binfluencersWindow("weekly", date).startAt!;
  if (completed) {
    const { data, error } = await (client as unknown as SupabaseClient).rpc(
      "ob_binfluencer_winner",
      { p_week: week.slice(0, 10) },
    );
    if (error) throw failure();
    return data as Winner | null;
  }
  const [winner] = await readBinfluencers(client, "weekly", "lover", date, { limit: 1 });
  return winner ? { username: winner.username, score: winner.score, week } : null;
}
