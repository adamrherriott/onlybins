import { useLayoutEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

declare module "@tanstack/history" {
  interface HistoryState {
    // A gallery may be several pages away from the originating map.
    onlybinsMapEntry?: string | undefined;
  }
}

// Keep typed searches in this tab's memory, scoped to the original history entry.
const entries = new Map<string, { state: unknown; href?: string; top?: number }>();

export function useBrowseState<T>(initial: T) {
  const key = useRouterState({ select: (s) => s.location.state.__TSR_key });
  const origin = useRouterState({
    select: (s) => (s.location.pathname === "/map" ? s.location.state.onlybinsMapEntry : undefined),
  });
  const [state, setState] = useState(initial);
  useLayoutEffect(() => {
    if (!key) return;
    // Browser Back reuses the key. The gallery's own link creates a new map entry.
    const entry = entries.get(key) ?? (origin ? entries.get(origin) : undefined);
    if (entry) setState(entry.state as T);
    else setState(initial);
    let frame = 0;
    if (entry?.href) {
      frame = requestAnimationFrame(() => {
        const link = Array.from(document.links).find((a) => a.href === entry.href);
        if (link && entry.top !== undefined) {
          link.focus({ preventScroll: true });
          window.scrollBy(0, link.getBoundingClientRect().top - entry.top);
        }
      });
    }
    return () => cancelAnimationFrame(frame);
  }, [key, origin, initial]);
  useLayoutEffect(() => {
    if (!key) return;
    const remember = (event: MouseEvent) => {
      const a = event.target instanceof Element ? event.target.closest("a") : null;
      if (!a || event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (entries.size >= 30) entries.delete(entries.keys().next().value!);
      entries.set(key, { state, href: a.href, top: a.getBoundingClientRect().top });
    };
    document.addEventListener("click", remember, true);
    return () => document.removeEventListener("click", remember, true);
  }, [key, state]);
  return [state, setState] as const;
}
