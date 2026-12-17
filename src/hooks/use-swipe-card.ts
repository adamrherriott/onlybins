import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import {
  SWIPE_VELOCITY_WINDOW_MS,
  swipeDecision,
  swipeExitDuration,
  swipePreviewOpacity,
  swipeReleaseVelocity,
  swipeReturnMotion,
  swipeTransformOffset,
  type SwipeSample,
  type VoteDecision,
} from "@/lib/voting";

type Gesture = {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  originOffset: number;
  cardWidth: number;
  axis: "pending" | "horizontal" | "vertical";
  samples: SwipeSample[];
};
const pose = (x: number) =>
  `translate3d(${x}px, 0, 0) rotate(${Math.max(-12, Math.min(12, x / 22))}deg)`;

function rememberSample(g: Gesture, event: PointerEvent<HTMLElement>) {
  g.samples.push({ x: event.clientX, y: event.clientY, time: event.timeStamp });
  while (
    g.samples.length > 32 ||
    (g.samples.length > 1 && event.timeStamp - g.samples[0]!.time > SWIPE_VELOCITY_WINDOW_MS)
  ) {
    g.samples.shift();
  }
}

/** Pointer movement updates only compositor transform and opacity, never React state. */
export function useSwipeCard(
  onVote: (decision: VoteDecision) => Promise<void>,
  onSaved: () => void,
  cardId?: string,
) {
  const cardRef = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLImageElement | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const animation = useRef<Animation | null>(null);
  const locked = useRef(false);
  const alive = useRef(true);
  const dragged = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      animation.current?.cancel();
      animation.current = null;
    };
  }, []);
  useEffect(() => {
    animation.current?.cancel();
    animation.current = null;
    gesture.current = null;
    if (cardRef.current) {
      cardRef.current.style.transform = pose(0);
      if (previewRef.current) {
        previewRef.current.style.opacity = String(
          swipePreviewOpacity(0, cardRef.current.offsetWidth),
        );
        previewRef.current.style.removeProperty("--preview-fade-duration");
      }
    }
  }, [cardId]);

  function updatePreview(offset: number, cardWidth: number, duration = 0) {
    const preview = previewRef.current;
    if (!preview) return;
    preview.style.setProperty("--preview-fade-duration", `${duration}ms`);
    preview.style.opacity = String(swipePreviewOpacity(offset, cardWidth));
  }

  function stopAnimation() {
    animation.current?.cancel();
    animation.current = null;
  }

  async function animatePose(
    card: HTMLElement,
    frames: Keyframe[],
    target: number,
    duration: number,
    easing = "cubic-bezier(.2,.75,.25,1)",
  ) {
    stopAnimation();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    updatePreview(target, card.offsetWidth, reduced ? 0 : duration);
    const next = card.animate(frames, {
      duration: reduced ? 0 : duration,
      easing,
      fill: "forwards",
    });
    animation.current = next;
    try {
      await next.finished;
    } catch {
      // Unmount or a new drag cancels motion.
    }
    if (animation.current === next) {
      card.style.transform = pose(target);
      next.cancel();
      animation.current = null;
    }
  }

  async function animateTo(x: number, duration: number) {
    const card = cardRef.current;
    if (!card) return;
    const from = getComputedStyle(card).transform;
    await animatePose(
      card,
      [{ transform: from === "none" ? pose(0) : from }, { transform: pose(x) }],
      x,
      duration,
    );
  }

  function returnToCentre() {
    const card = cardRef.current;
    if (!card) return;
    const from = getComputedStyle(card).transform;
    const offset = swipeTransformOffset(from);
    const { duration, rebound } = swipeReturnMotion(offset);
    if (!duration || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stopAnimation();
      card.style.transform = pose(0);
      updatePreview(0, card.offsetWidth);
      return;
    }
    // One bounded overshoot, then a quiet settle; transform-only keyframes
    // let the browser run the motion without a JavaScript animation loop.
    const frames: Keyframe[] = rebound
      ? [
          { transform: from, offset: 0, easing: "cubic-bezier(.2,.65,.35,1)" },
          { transform: pose(rebound), offset: 0.68, easing: "cubic-bezier(.35,0,.3,1)" },
          { transform: pose(0), offset: 1 },
        ]
      : [{ transform: from }, { transform: pose(0) }];
    void animatePose(card, frames, 0, duration, rebound ? "linear" : "cubic-bezier(.2,.75,.25,1)");
  }

  async function decide(decision: VoteDecision, duration = 280) {
    if (locked.current || !cardRef.current || !cardId) return;
    locked.current = true;
    gesture.current = null;
    setBusy(true);
    const distance = window.innerWidth + cardRef.current.offsetWidth;
    const exit = animateTo(decision === "love" ? distance : -distance, duration);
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
    if (locked.current || gesture.current || !event.isPrimary || event.button !== 0) return;
    const card = event.currentTarget;
    // Freeze the actual in-flight pose before cancelling the spring. A fresh
    // gesture gets its own distance/velocity so residual movement cannot vote.
    const from = getComputedStyle(card).transform;
    const originOffset = swipeTransformOffset(from);
    stopAnimation();
    card.style.transform = from === "none" ? pose(0) : from;
    const cardWidth = card.offsetWidth;
    updatePreview(originOffset, cardWidth);
    dragged.current = Math.abs(originOffset) >= 0.5;
    gesture.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      dx: 0,
      dy: 0,
      originOffset,
      cardWidth,
      axis: "pending",
      samples: [],
    };
    rememberSample(gesture.current, event);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId || locked.current) return;
    g.dx = event.clientX - g.x;
    g.dy = event.clientY - g.y;
    rememberSample(g, event);
    if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) >= 8) dragged.current = true;
    if (g.axis === "pending" && Math.max(Math.abs(g.dx), Math.abs(g.dy)) >= 6) {
      g.axis = Math.abs(g.dx) > Math.abs(g.dy) * 1.3 ? "horizontal" : "vertical";
    }
    if (g.axis !== "horizontal") return;
    event.currentTarget.style.transform = pose(g.originOffset + g.dx);
    updatePreview(g.originOffset + g.dx, g.cardWidth);
  }

  function end(event: PointerEvent<HTMLElement>) {
    const g = gesture.current;
    if (!g || g.id !== event.pointerId) return;
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= 8) dragged.current = true;
    rememberSample(g, event);
    const velocity = swipeReleaseVelocity(g.samples);
    const decision = g.axis === "horizontal" ? swipeDecision(dx, dy, g.cardWidth, velocity) : null;
    if (g.axis === "horizontal") {
      event.currentTarget.style.transform = pose(g.originOffset + dx);
      updatePreview(g.originOffset + dx, g.cardWidth);
    }
    if (decision) {
      void decide(decision, swipeExitDuration(velocity * Math.sign(dx)));
    } else returnToCentre();
  }

  function cancel(event: PointerEvent<HTMLElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    gesture.current = null;
    returnToCentre();
  }

  function clickCapture(event: MouseEvent<HTMLElement>) {
    if (!dragged.current && !locked.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragged.current = false;
  }

  return {
    cardRef,
    previewRef,
    busy,
    decide,
    handlers: {
      onPointerDown: start,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClickCapture: clickCapture,
    },
  };
}
