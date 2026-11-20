import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import type { BinboardPeriod } from './binboard';
import { binfluencersWindow, rankBinfluencers, type BinfluencersSort, type BinfluencerCandidate } from './binfluencers';
import { avatarPathForUser } from './avatars';

type Client = SupabaseClient<Database>;
type ApprovedBin = { id: string; owner_id: string; created_at: string };
type Vote = { id: string; bin_id: string; voter_id: string; decision: 'love' | 'pass'; created_at: string };
const failure = () => new Error('Could not load Binfluencers. Please try again.');

async function readApprovedBins(client: Client, asOf: string) {
  const rows: ApprovedBin[] = [];
  let cursor: string | undefined;
  for (;;) {
    let query = client.from('bins').select('id, owner_id, created_at')
      .eq('moderation_status', 'approved').lte('created_at', asOf)
      .order('id', { ascending: true }).limit(250);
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
      let query = client.from('profiles').select('id, username, avatar_url')
        .in('id', ids.slice(i, i + 100)).order('id', { ascending: true }).limit(100);
      if (cursor) query = query.gt('id', cursor);
      const result = await query;
      if (result.error || !result.data) throw failure();
      if (!result.data.length) break;
      for (const row of result.data) names.set(row.id, {
        username: row.username, avatarPath: avatarPathForUser(row.avatar_url, row.id),
      });
      const next = result.data.at(-1)!.id;
      if (next === cursor) throw failure();
      cursor = next;
    }
  }
  return names;
}

async function readVotes(client: Client, startAt: string | null, asOf: string): Promise<Vote[]> {
  const rows: Vote[] = [];
  let cursor: string | undefined;
  for (;;) {
    let query = client.from('votes').select('id, bin_id, voter_id, decision, created_at')
      .lte('created_at', asOf).order('id', { ascending: true }).limit(250);
    if (startAt) query = query.gte('created_at', startAt);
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

export async function readBinfluencers(client: Client, period: BinboardPeriod, sort: BinfluencersSort, now = new Date()) {
  const window = binfluencersWindow(period, now);
  const approved = await readApprovedBins(client, window.asOf);
  if (!approved.length) return [];
  const approvedById = new Map(approved.map(bin => [bin.id, bin]));
  const votes = await readVotes(client, window.startAt, window.asOf);
  const participants = new Set(approved.map(bin => bin.owner_id));
  const startMs = window.startAt ? Date.parse(window.startAt) : -Infinity;
  const uploads = new Map<string, number>();
  const lovesReceived = new Map<string, number>();
  const passesReceived = new Map<string, number>();
  const lovesShared = new Map<string, number>();
  const passesShared = new Map<string, number>();

  for (const bin of approved) {
    if (Date.parse(bin.created_at) >= startMs)
      uploads.set(bin.owner_id, (uploads.get(bin.owner_id) ?? 0) + 1);
  }
  for (const vote of votes) {
    const bin = approvedById.get(vote.bin_id);
    if (!bin) continue;
    participants.add(vote.voter_id);
    if (vote.decision === 'love') {
      lovesReceived.set(bin.owner_id, (lovesReceived.get(bin.owner_id) ?? 0) + 1);
      lovesShared.set(vote.voter_id, (lovesShared.get(vote.voter_id) ?? 0) + 1);
    } else {
      passesReceived.set(bin.owner_id, (passesReceived.get(bin.owner_id) ?? 0) + 1);
      passesShared.set(vote.voter_id, (passesShared.get(vote.voter_id) ?? 0) + 1);
    }
  }

  const names = await readUsernames(client, [...participants]);
  const candidates: BinfluencerCandidate[] = [...participants].flatMap(id => {
    const profile = names.get(id);
    if (!profile) return [];
    return [{ id, username: profile.username, binCount: uploads.get(id) ?? 0,
      loveCount: lovesReceived.get(id) ?? 0, passCount: passesReceived.get(id) ?? 0,
      votedLoveCount: lovesShared.get(id) ?? 0,
      votedPassCount: passesShared.get(id) ?? 0,
      ...(profile.avatarPath ? { avatarPath: profile.avatarPath } : {}),
    }];
  });
  return rankBinfluencers(candidates, sort);
}
