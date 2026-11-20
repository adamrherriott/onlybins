import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { swipeDecision, type VoteDecision } from '@/lib/voting';

type Gesture = { id: number; x: number; y: number; dx: number; dy: number; axis: 'pending' | 'horizontal' | 'vertical' };
const pose = (x: number) => `translate3d(${x}px, 0, 0) rotate(${Math.max(-12, Math.min(12, x / 22))}deg)`;

/** Pointer movement writes only a compositor transform, never React state. */
export function useSwipeCard(onVote: (decision: VoteDecision) => Promise<void>, onSaved: () => void, cardId?: string) {
  const cardRef = useRef<HTMLElement | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const animation = useRef<Animation | null>(null);
  const locked = useRef(false);
  const alive = useRef(true);
  const dragged = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; animation.current?.cancel(); };
  }, []);
  useEffect(() => {
    animation.current?.cancel();
    if (cardRef.current) cardRef.current.style.transform = pose(0);
  }, [cardId]);

  async function animateTo(x: number, duration: number) {
    const card = cardRef.current;
    if (!card) return;
    const from = getComputedStyle(card).transform;
    animation.current?.cancel();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = card.animate([{ transform: from === 'none' ? pose(0) : from }, { transform: pose(x) }], {
      duration: reduced ? 0 : duration, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'forwards',
    });
    animation.current = next;
    try { await next.finished; } catch { /* Unmount or a new drag cancels motion. */ }
    if (animation.current === next) {
      card.style.transform = pose(x);
      next.cancel();
      animation.current = null;
    }
  }

  async function decide(decision: VoteDecision) {
    if (locked.current || !cardRef.current || !cardId) return;
    locked.current = true;
    gesture.current = null;
    setBusy(true);
    const distance = window.innerWidth + cardRef.current.offsetWidth;
    const exit = animateTo(decision === 'love' ? distance : -distance, 280);
    try {
      // Neither a fast response nor a slow connection reveals the next card early.
      await Promise.all([exit, onVote(decision)]);
      if (alive.current) onSaved();
    } catch {
      await animateTo(0, 240);
    } finally {
      locked.current = false;
      if (alive.current) setBusy(false);
    }
  }

  function start(event: PointerEvent<HTMLElement>) {
    if (locked.current || !event.isPrimary || event.button !== 0) return;
    dragged.current = false;
    animation.current?.cancel();
    event.currentTarget.style.transform = pose(0);
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0, axis: 'pending' };
  }
  function move(event: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId || locked.current) return;
    g.dx = event.clientX - g.x;
    g.dy = event.clientY - g.y;
    if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) >= 8) dragged.current = true;
    if (g.axis === 'pending' && Math.max(Math.abs(g.dx), Math.abs(g.dy)) >= 6) {
      g.axis = Math.abs(g.dx) > Math.abs(g.dy) * 1.3 ? 'horizontal' : 'vertical';
      if (g.axis === 'horizontal') event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (g.axis !== 'horizontal') return;
    event.currentTarget.style.transform = pose(g.dx);
  }
  function end(event: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const decision = g.axis === 'horizontal' ? swipeDecision(event.clientX - g.x, 0) : null;
    if (decision) void decide(decision);
    else void animateTo(0, 220);
  }
  function cancel() {
    if (!gesture.current) return;
    gesture.current = null;
    void animateTo(0, 220);
  }
  function clickCapture(event: MouseEvent<HTMLElement>) {
    if (!dragged.current && !locked.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragged.current = false;
  }
  return { cardRef, busy, decide, handlers: { onPointerDown: start, onPointerMove: move, onPointerUp: end, onPointerCancel: cancel, onLostPointerCapture: cancel, onClickCapture: clickCapture } };
}
