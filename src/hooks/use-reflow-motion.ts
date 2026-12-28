import { useLayoutEffect, useRef } from "react";

const motionQuery = "(prefers-reduced-motion: reduce)";

type Snapshot = {
  root: HTMLElement;
  target: string;
  capturedAt: number;
  width: number;
  scrollTop: number;
  positions: Map<string, DOMRect>;
};

function rows(root: HTMLElement) {
  return Array.from(root.children).filter(
    (node): node is HTMLElement => node instanceof HTMLElement && !!node.dataset["reflowId"],
  );
}

/**
 * Capture only before an intentional reorder or a confirmed removal.
 * Animate surviving elements, never retain deleted content or change DOM/tab order.
 */
export function useReflowMotion<T extends HTMLElement>(ids: readonly string[]) {
  const root = useRef<T>(null);
  const before = useRef<Snapshot | null>(null);
  const animations = useRef<Animation[]>([]);
  const signature = JSON.stringify(ids);

  function capture(nextIds: readonly string[]) {
    before.current = null;
    for (const animation of animations.current) animation.cancel();
    animations.current = [];
    const list = root.current;
    const target = JSON.stringify(nextIds);
    if (target === signature || !list || window.matchMedia?.(motionQuery).matches) return;
    before.current = {
      root: list,
      target,
      capturedAt: performance.now(),
      width: list.clientWidth,
      scrollTop: list.scrollTop,
      positions: new Map(
        rows(list).map((node) => [node.dataset["reflowId"]!, node.getBoundingClientRect()]),
      ),
    };
  }

  useLayoutEffect(() => {
    const snapshot = before.current;
    before.current = null;
    const list = root.current;
    const media = window.matchMedia?.(motionQuery);
    if (
      !snapshot ||
      snapshot.target !== signature ||
      performance.now() - snapshot.capturedAt > 750 ||
      list !== snapshot.root ||
      media?.matches ||
      list.clientWidth !== snapshot.width ||
      list.scrollTop !== snapshot.scrollTop
    )
      return;

    for (const node of rows(list)) {
      const old = snapshot.positions.get(node.dataset["reflowId"]!);
      const next = node.getBoundingClientRect();
      if (!old || !next.width || !next.height || typeof node.animate !== "function") continue;
      const x = old.left - next.left;
      const y = old.top - next.top;
      // Off-screen and large moves should be immediate.
      if (
        next.bottom < 0 ||
        next.top > window.innerHeight ||
        Math.hypot(x, y) < 1 ||
        Math.abs(x) > list.clientWidth ||
        Math.abs(y) > window.innerHeight
      )
        continue;
      const animation = node.animate(
        [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
        { duration: 200, easing: "cubic-bezier(.2,.75,.25,1)" },
      );
      animations.current.push(animation);
      animation.onfinish = () => {
        animation.cancel();
        animations.current = animations.current.filter((entry) => entry !== animation);
      };
    }

    function stop() {
      for (const animation of animations.current) animation.cancel();
      animations.current = [];
    }
    function preferenceChanged(event: MediaQueryListEvent) {
      if (event.matches) stop();
    }
    media?.addEventListener?.("change", preferenceChanged);
    return () => {
      stop();
      media?.removeEventListener?.("change", preferenceChanged);
    };
  }, [signature]);

  return { root, capture };
}
