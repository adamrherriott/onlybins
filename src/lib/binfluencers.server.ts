import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { BinboardPeriod } from './binboard';
import {
  binfluencersWindow,
  rankBinfluencers,
  type BinfluencersSort,
  type BinfluencerCandidate,
} from './binfluencers';
import { avatarPathForUser } from './avatars';

type Client = SupabaseClient<Database>;
type ApprovedBin = { id: string; owner_id: string; created_at: string };
const failure = () => new Error('Could not load Binfluencers. Please try again.');

async function readApprovedBins(client: Client, asOf: string) {
  const rows: ApprovedBin[] = [];
  let cursor: string | undefined;
  for (;;) {
    let query = client
      .from('bins')
      .select('id, owner_id, created_at')
      .eq('moderation_status', 'approved')
      .lte('created_at', asOf)
      .order('id', { ascending: true })
      .limit(250);
    if (cursor) query = query.gt('id', cursor);
    const result = await query;
    if (result.error || !result.data) throw failure();
    if (!result.data.length) break;
    rows.push(...result.data);
    const next = result.data.at(-1)!.id;
    if (next === cursor) throw failure();
    cursor = next;
  }
  return rows;
}

async function readUsernames(client: Client, ids: string[]) {
  const names = new Map<string, { username: string; avatarPath: string | null }>();
  for (let i = 0; i < ids.length; i += 100) {
    let cursor: string | undefined;
    for (;;) {
      let query = client
        .from('profiles')
        .select('id, username, avatar_url')
        .in('id', ids.slice(i, i + 100))
        .order('id', { ascending: true })
        .limit(100);
      if (cursor) query = query.gt('id', cursor);
      const result = await query;
      if (result.error || !result.data) throw failure();
      if (!result.data.length) break;
      for (const row of result.data)
        names.set(row.id, {
          username: row.username,
          avatarPath: avatarPathForUser(row.avatar_url, row.id),
        });
      const next = result.data.at(-1)!.id;
      if (next === cursor) throw failure();
      cursor = next;
    }
  }
  return names;
}

export async function readBinfluencers(
  client: Client,
  period: BinboardPeriod,
  sort: BinfluencersSort,
  now = new Date(),
) {
  const window = binfluencersWindow(period, now);
  const approved = await readApprovedBins(client, window.asOf);
  const owners = [...new Set(approved.map((bin) => bin.owner_id))];
  if (!owners.length) return [];
  const names = await readUsernames(client, owners);
  const uploads = new Map<string, number>();
  const startMs = window.startAt ? Date.parse(window.startAt) : -Infinity;
  for (const bin of approved) {
    if (Date.parse(bin.created_at) >= startMs)
      uploads.set(bin.owner_id, (uploads.get(bin.owner_id) ?? 0) + 1);
  }

  const candidates: BinfluencerCandidate[] = [];
  // Bounded concurrency keeps this first version suitable for a small community.
  // HEAD/count requests never retrieve individual votes or voter identities.
  for (let i = 0; i < owners.length; i += 6) {
    await Promise.all(
      owners.slice(i, i + 6).map(async (ownerId) => {
        const profile = names.get(ownerId);
        if (!profile) return;
        let query = client
          .from('votes')
          .select('id, bins!inner(owner_id, moderation_status)', { count: 'exact', head: true })
          .eq('decision', 'love')
          .eq('bins.owner_id', ownerId)
          .eq('bins.moderation_status', 'approved')
          .lte('bins.created_at', window.asOf)
          .lte('created_at', window.asOf);
        if (window.startAt) query = query.gte('created_at', window.startAt);
        const result = await query;
        if (result.error || result.count === null) throw failure();
        candidates.push({
          id: ownerId,
          username: profile.username,
          binCount: uploads.get(ownerId) ?? 0,
          loveCount: result.count,
          ...(profile.avatarPath ? { avatarPath: profile.avatarPath } : {}),
        });
      }),
    );
  }
  return rankBinfluencers(candidates, sort);
}
