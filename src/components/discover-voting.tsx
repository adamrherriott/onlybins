import { useRef, useState, type PointerEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Heart, MapPin, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading } from '@/components/onlybins';
import { categoryLabel, friendlyError } from '@/lib/bins';
import { keyDecision, swipeDecision, type VoteDecision } from '@/lib/voting';
import { getVotingQueue, submitVote } from '@/lib/voting.functions';

export function DiscoverVoting({ userId }: { userId: string }) {
  const fetchQueue = useServerFn(getVotingQueue);
  const saveVote = useServerFn(submitVote);
  const client = useQueryClient();
  const queryKey = ['discover-voting', userId];
  const queue = useQuery({ queryKey, queryFn: () => fetchQueue(), staleTime: 0 });
  const bin = queue.data?.[0];
  const [notice, setNotice] = useState('');
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const locked = useRef(false);
  const mutation = useMutation({
    mutationFn: (decision: VoteDecision) => {
      if (!bin) throw new Error('No bin available.');
      return saveVote({ data: { binId: bin.id, decision } });
    },
    onSuccess: (result, decision) => {
      setNotice(result.status === 'already-voted' ? 'Your earlier vote is already saved.' : decision === 'love' ? 'Love saved.' : 'Pass saved.');
      client.setQueryData<NonNullable<typeof queue.data>>(queryKey, rows => rows?.filter(b => b.id !== bin?.id));
      void client.invalidateQueries({ queryKey });
    },
    onSettled: () => { locked.current = false; },
  });
  function decide(decision: VoteDecision) {
    if (!bin || locked.current || mutation.isPending) return;
    locked.current = true;
    setNotice('');
    mutation.mutate(decision);
  }
  function start(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.button !== 0 || mutation.isPending) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function end(event: PointerEvent<HTMLElement>) {
    const origin = pointer.current;
    pointer.current = null;
    if (!origin || origin.id !== event.pointerId) return;
    const decision = swipeDecision(event.clientX - origin.x, event.clientY - origin.y);
    if (decision) decide(decision);
  }
  if (queue.isPending) return <Loading label="Finding your next bin…" />;
  if (queue.isError) return <ErrorState message={friendlyError(queue.error)} onRetry={() => void queue.refetch()} />;
  if (!bin) return <div className="empty-state"><Check className="text-primary" size={36} /><h2>You’re all caught up.</h2><p>No more approved bins to vote on right now. Come back for fresh finds.</p><p role="status">{notice}</p><Button variant="outline" disabled={queue.isFetching} onClick={() => void queue.refetch()}><RefreshCw className={queue.isFetching ? 'animate-spin' : ''} /> Check for new bins</Button></div>;
  return <section className="voting-feed" aria-label="Discover voting" aria-busy={mutation.isPending} onKeyDown={event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const decision = keyDecision(event.key);
    if (decision) { event.preventDefault(); decide(decision); }
  }}>
    <article key={bin.id} className="photo-card photo-enter voting-card" tabIndex={0} aria-label={`${bin.title}, ${bin.city}, ${bin.country}`} onPointerDown={start} onPointerUp={end} onPointerCancel={() => { pointer.current = null; }}>
      {bin.imageUrl ? <img src={bin.imageUrl} alt={bin.title} draggable={false} /> : <div className="photo-unavailable">Photo unavailable</div>}
      <div className="photo-top"><span className="category-pill">{categoryLabel(bin.category)}</span></div>
      <div className="photo-info"><h2>{bin.title}</h2><p className="flex items-center gap-1"><MapPin size={14} /> {bin.city}, {bin.country}</p>{bin.caption && <p className="caption">{bin.caption}</p>}<p className="submitter">{bin.username ? `@${bin.username}` : 'OnlyBins member'}</p></div>
    </article>
    <div className="decision-bar"><Button variant="pass" disabled={mutation.isPending} aria-keyshortcuts="ArrowLeft" onClick={() => decide('pass')}><X /> Pass</Button><Button variant="love" disabled={mutation.isPending} aria-keyshortcuts="ArrowRight" onClick={() => decide('love')}><Heart /> Love</Button></div>
    <div className="vote-feedback" role="status" aria-live="polite">{mutation.isPending ? 'Saving your vote…' : notice}</div>
    {mutation.isError && <div className="vote-error" role="alert"><p>{friendlyError(mutation.error)}</p><Button variant="outline" onClick={() => { mutation.reset(); void queue.refetch(); }}><RefreshCw /> Refresh Discover</Button></div>}
    <div className="text-center"><Link className="text-sm text-muted-foreground underline" to="/bin/$id" params={{ id: bin.id }}>View bin</Link></div>
  </section>;
}