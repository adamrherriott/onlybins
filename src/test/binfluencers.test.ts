import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { binfluencersWindow, parseBinfluencersSort, rankBinfluencers } from '../lib/binfluencers';
import { readBinfluencers } from '../lib/binfluencers.server';

type Row = Record<string, string>;
type Tables = { bins: Row[]; profiles: Row[]; votes: Row[] };
type QueryLog = { table: string; columns: string; head: boolean };
type Response = { data: Row[] | null; count: number | null; error: { message: string } | null };
const clock = new Date('2026-11-20T12:00:00.000Z');
function fixture(): Tables {
  return {
    profiles: [{ id: 'a', username: 'alice' }, { id: 'b', username: 'bob' }, { id: 'c', username: 'private_user' }],
    bins: [
      { id: '01', owner_id: 'a', created_at: '2020-01-01T00:00:00Z', moderation_status: 'approved' },
      { id: '02', owner_id: 'a', created_at: '2026-11-17T00:00:00Z', moderation_status: 'approved' },
      { id: '03', owner_id: 'b', created_at: '2020-01-01T00:00:00Z', moderation_status: 'approved' },
      { id: '04', owner_id: 'b', created_at: '2026-11-18T00:00:00Z', moderation_status: 'approved' },
      { id: '05', owner_id: 'c', created_at: '2026-11-18T00:00:00Z', moderation_status: 'hidden' },
    ],
    votes: [
      { id: '1', bin_id: '01', voter_id: 'a', decision: 'love', created_at: '2026-11-16T00:00:00Z' },
      { id: '2', bin_id: '01', voter_id: 'b', decision: 'love', created_at: '2026-11-20T11:00:00Z' },
      { id: '3', bin_id: '02', voter_id: 'b', decision: 'pass', created_at: '2026-11-19T00:00:00Z' },
      { id: '4', bin_id: '03', voter_id: 'a', decision: 'love', created_at: '2026-11-15T23:59:59Z' },
      { id: '5', bin_id: '05', voter_id: 'a', decision: 'love', created_at: '2026-11-19T00:00:00Z' },
    ],
  };
}

function fakeClient(tables: Tables, cap = 1000, failTable = '') {
  const log: QueryLog[] = [];
  class Query {
    table: keyof Tables;
    filters: ((row: Row) => boolean)[] = [];
    maximum = 1000;
    head = false;
    constructor(table: keyof Tables) { this.table = table; }
    field(row: Row, key: string): string | undefined {
      return key.startsWith('bins.')
        ? tables.bins.find(bin => bin['id'] === row['bin_id'])?.[key.slice(5)]
        : row[key];
    }
    select(columns: string, options?: { count?: string; head?: boolean }) {
      this.head = options?.head ?? false;
      log.push({ table: this.table, columns, head: this.head });
      return this;
    }
    eq(key: string, value: string) { this.filters.push(row => this.field(row, key) === value); return this; }
    gt(key: string, value: string) { this.filters.push(row => (this.field(row, key) ?? '') > value); return this; }
    gte(key: string, value: string) { this.filters.push(row => Date.parse(this.field(row, key) ?? '') >= Date.parse(value)); return this; }
    lte(key: string, value: string) { this.filters.push(row => Date.parse(this.field(row, key) ?? '') <= Date.parse(value)); return this; }
    in(key: string, values: string[]) { this.filters.push(row => values.includes(this.field(row, key) ?? '')); return this; }
    order() { return this; }
    limit(value: number) { this.maximum = value; return this; }
    then(resolve: (value: Response) => unknown, reject?: (reason: unknown) => unknown) {
      if (this.table === failTable) return Promise.resolve({ data: null, count: null, error: { message: 'Private database diagnostic' } }).then(resolve, reject);
      const rows = tables[this.table].filter(row => this.filters.every(filter => filter(row)))
        .sort((a, b) => (a['id'] ?? '').localeCompare(b['id'] ?? ''));
      return Promise.resolve({ data: this.head ? null : rows.slice(0, Math.min(cap, this.maximum)), count: this.head ? rows.length : null, error: null }).then(resolve, reject);
    }
  }
  return { client: { from: (table: keyof Tables) => new Query(table) } as unknown as Parameters<typeof readBinfluencers>[0], log };
}

describe('Binfluencers', () => {
  it('uses UTC calendar boundaries including Monday weeks and year transitions', () => {
    assert.equal(binfluencersWindow('weekly', clock).startAt, '2026-11-16T00:00:00.000Z');
    assert.equal(binfluencersWindow('monthly', clock).startAt, '2026-11-01T00:00:00.000Z');
    assert.equal(binfluencersWindow('yearly', clock).startAt, '2026-01-01T00:00:00.000Z');
    assert.equal(binfluencersWindow('all', clock).startAt, null);
    assert.equal(binfluencersWindow('weekly', new Date('2027-01-03T23:00:00Z')).startAt, '2026-12-28T00:00:00.000Z');
  });
  it('counts new Loves on older approved bins and keeps uploads independent', async () => {
    const { client } = fakeClient(fixture());
    assert.deepEqual(await readBinfluencers(client, 'weekly', 'loves', clock), [{ rank: 1, username: 'alice', binCount: 1, loveCount: 2 }]);
  });
  it('includes uploaders with zero Loves in Most bins', async () => {
    const { client } = fakeClient(fixture());
    assert.deepEqual(await readBinfluencers(client, 'weekly', 'bins', clock), [
      { rank: 1, username: 'alice', binCount: 1, loveCount: 2 },
      { rank: 2, username: 'bob', binCount: 1, loveCount: 0 },
    ]);
  });
  it('includes earlier votes for monthly and all-time periods', async () => {
    const { client } = fakeClient(fixture());
    assert.equal((await readBinfluencers(client, 'monthly', 'loves', clock)).find(row => row.username === 'bob')?.loveCount, 1);
    assert.deepEqual((await readBinfluencers(client, 'all', 'loves', clock)).map(row => row.binCount), [2, 2]);
  });
  it('continues pagination even when the server returns fewer rows than requested', async () => {
    const data = fixture();
    data.bins.push({ id: '06', owner_id: 'a', created_at: '2026-11-19T00:00:00Z', moderation_status: 'approved' });
    const { client } = fakeClient(data, 1);
    assert.equal((await readBinfluencers(client, 'weekly', 'bins', clock))[0]?.binCount, 2);
  });
  it('does not return private profiles, voter identities or raw vote rows', async () => {
    const { client, log } = fakeClient(fixture());
    const rows = await readBinfluencers(client, 'weekly', 'loves', clock);
    assert.ok(!JSON.stringify(rows).includes('private_user'));
    assert.deepEqual(Object.keys(rows[0]!).sort(), ['binCount', 'loveCount', 'rank', 'username']);
    assert.ok(log.filter(query => query.table === 'votes').every(query => query.head && !query.columns.includes('voter_id')));
  });
  it('counts self-Loves and excludes Pass votes and future votes', async () => {
    const data = fixture();
    data.votes.push({ id: '6', bin_id: '01', voter_id: 'c', decision: 'love', created_at: '2026-11-21T00:00:00Z' });
    const { client } = fakeClient(data);
    assert.equal((await readBinfluencers(client, 'weekly', 'loves', clock))[0]?.loveCount, 2);
  });
  it('removes hidden bins and their Loves on the next read', async () => {
    const data = fixture();
    const { client } = fakeClient(data);
    data.bins[0]!['moderation_status'] = 'hidden';
    assert.deepEqual(await readBinfluencers(client, 'weekly', 'loves', clock), []);
    assert.equal((await readBinfluencers(client, 'weekly', 'bins', clock)).length, 2);
  });
  it('returns an empty list when there are no approved bins', async () => {
    const data = fixture();
    for (const bin of data.bins) bin['moderation_status'] = 'pending';
    assert.deepEqual(await readBinfluencers(fakeClient(data).client, 'all', 'bins', clock), []);
  });
  it('aggregates every owner before applying the top-100 result limit', async () => {
    const data: Tables = { bins: [], profiles: [], votes: [] };
    for (let index = 0; index < 101; index++) {
      const id = String(index).padStart(3, '0');
      data.profiles.push({ id, username: 'user_' + id });
      data.bins.push({ id, owner_id: id, created_at: '2026-11-17T00:00:00Z', moderation_status: 'approved' });
      data.votes.push({ id, bin_id: id, voter_id: id, created_at: '2026-11-17T00:00:00Z', decision: 'love' });
    }
    data.votes.push({ id: 'extra', bin_id: '100', voter_id: '000', created_at: '2026-11-18T00:00:00Z', decision: 'love' });
    const rows = await readBinfluencers(fakeClient(data).client, 'all', 'loves', clock);
    assert.equal(rows.length, 100);
    assert.equal(rows[0]?.username, 'user_100');
    assert.equal(rows[0]?.loveCount, 2);
  });
  it('uses deterministic ties and validates the browser sorting default', () => {
    const rows = rankBinfluencers([{ id: 'b', username: 'b', binCount: 2, loveCount: 2 }, { id: 'a', username: 'a', binCount: 2, loveCount: 2 }], 'loves');
    assert.deepEqual(rows.map(row => row.username), ['a', 'b']);
    assert.equal(parseBinfluencersSort(undefined), 'loves');
    assert.equal(parseBinfluencersSort('invalid'), 'loves');
    assert.equal(parseBinfluencersSort('bins'), 'bins');
  });
  it('fails with a public-safe error instead of returning partial totals', async () => {
    await assert.rejects(readBinfluencers(fakeClient(fixture(), 1000, 'votes').client, 'weekly', 'loves', clock), { message: 'Could not load Binfluencers. Please try again.' });
  });
});
