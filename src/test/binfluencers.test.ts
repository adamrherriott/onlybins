import assert from 'node:assert/strict';
import { describe, it } from 'vitest';
import { binfluencersWindow, parseBinfluencersSort, previousBinfluencerWeek, rankBinfluencers, type BinfluencerCandidate } from '../lib/binfluencers';

const alice: BinfluencerCandidate = { id: 'a', username: 'alice', binCount: 1, loveCount: 4, passCount: 1, votedLoveCount: 2, votedPassCount: 1 };
const bob: BinfluencerCandidate = { id: 'b', username: 'bob', binCount: 0, loveCount: 0, passCount: 0, votedLoveCount: 1, votedPassCount: 2 };
const carol: BinfluencerCandidate = { id: 'c', username: 'carol', binCount: 2, loveCount: 0, passCount: 1, votedLoveCount: 0, votedPassCount: 0 };

describe('Binfluencers ranking', () => {
  it('uses UTC calendar windows, beginning weeks on Monday', () => {
    const now = new Date('2026-11-20T12:00:00Z');
    assert.equal(binfluencersWindow('weekly', now).startAt, '2026-11-16T00:00:00.000Z');
    assert.equal(binfluencersWindow('monthly', now).startAt, '2026-11-01T00:00:00.000Z');
    assert.equal(binfluencersWindow('yearly', now).startAt, '2026-01-01T00:00:00.000Z');
    assert.equal(binfluencersWindow('all', now).startAt, null);
  });
  it('selects the last completed UTC week across a year boundary', () => {
    const close = previousBinfluencerWeek(new Date('2027-01-04T00:00:00Z'));
    assert.equal(close.toISOString(), '2027-01-03T23:59:59.999Z');
    assert.equal(binfluencersWindow('weekly', close).startAt, '2026-12-28T00:00:00.000Z');
  });
  it('lists inactive accounts after ranked users without truncating the admin list', () => {
    const inactive = Array.from({ length: 105 }, (_, i) => ({
      id: `inactive-${i}`, username: `inactive-${i}`, binCount: 0, loveCount: 0,
      passCount: 0, votedLoveCount: 0, votedPassCount: 0,
    }));
    const rows = rankBinfluencers([...inactive, { ...carol, passCount: 8 }], 'lover', Infinity, true);
    assert.equal(rows.length, 106);
    assert.equal(rows[0]?.rank, 1);
    assert.equal(rows[0]?.score, -4);
    assert.equal(rows[105]?.rank, 0);
  });
  it('keeps voters without uploads on Love Shared', () => {
    const rows = rankBinfluencers([alice, bob, carol], 'shared');
    assert.deepEqual(rows.map(row => [row.username, row.rank]), [['alice', 1], ['bob', 1]]);
    assert.deepEqual(rows.map(row => [row.votedLoveCount, row.votedPassCount]), [[2, 1], [1, 2]]);
  });
  it('credits uploads twice and votes once on Bin Lover', () => {
    const rows = rankBinfluencers([alice, bob, carol], 'lover');
    assert.deepEqual(rows.map(row => [row.username, row.score, row.rank]), [
      ['alice', 8, 1], ['bob', 3, 2], ['carol', 3, 2],
    ]);
  });
  it('keeps active users visible even when received Passes make their score negative', () => {
    const rows = rankBinfluencers([{ ...carol, passCount: 8 }], 'lover');
    assert.equal(rows[0]?.score, -4);
  });
  it('does not break ties with another category and uses stable alphabetical display', () => {
    const rows = rankBinfluencers([bob, alice, carol], 'shared');
    assert.deepEqual(rows.map(row => row.rank), [1, 1]);
    assert.deepEqual(rankBinfluencers([bob, alice, carol], 'bins').map(row => [row.username, row.rank]), [['carol', 1], ['alice', 2]]);
    assert.deepEqual(rankBinfluencers([bob, alice, carol], 'loves').map(row => row.username), ['alice']);
  });
  it('honours explicit URL categories and defaults to Bin Lover', () => {
    assert.equal(parseBinfluencersSort('bins'), 'bins');
    assert.equal(parseBinfluencersSort('loves'), 'loves');
    assert.equal(parseBinfluencersSort('shared'), 'shared');
    assert.equal(parseBinfluencersSort('lover'), 'lover');
    assert.equal(parseBinfluencersSort(undefined), 'lover');
    assert.equal(parseBinfluencersSort('unknown'), 'lover');
  });
});
