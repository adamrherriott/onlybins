import { useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useRouterState } from "@tanstack/react-router";

declare module "@tanstack/history" {
  interface HistoryState {
    // A gallery may be several pages away from the originating map.
    onlybinsMapEntry?: string | undefined;
  }
}

// Keep typed searches in this tab's memory, scoped to the original history entry.
const entries = new Map<string, { state: unknown; href?: string; top?: number }>();

// Reuse only the shuffle seed. Every return still reads current public approvals.
export function guestOrder(key: string | undefined): string {
  const seed = key && entries.get(key)?.state;
  return typeof seed === "string" && seed ? seed : crypto.randomUUID();
}

function restoreLink(link: HTMLAnchorElement, top: number) {
  link.focus({ preventScroll: true });
  window.scrollBy(0, link.getBoundingClientRect().top - top);
}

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
        if (link && entry.top !== undefined) restoreLink(link, entry.top);
      });
    }
    return () => cancelAnimationFrame(frame);
  }, [key, origin, initial]);
  useLayoutEffect(() => {
    if (!key) return;
    const remember = (event: MouseEvent) => {
      const a = event.target instanceof Element ? event.target.closest("a") : null;
      if (!a || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (a.target === "_blank" || a.origin !== window.location.origin) return;
      entries.delete(key);
      if (entries.size >= 30) entries.delete(entries.keys().next().value!);
      entries.set(
        key,
        a.closest("footer")
          ? { state }
          : { state, href: a.href, top: a.getBoundingClientRect().top },
      );
    };
    document.addEventListener("click", remember, true);
    return () => document.removeEventListener("click", remember, true);
  }, [key, state]);
  return [state, setState] as const;
}

// The same link can appear in the header and footer. Restore the actual
// footer shortcut after the route resolves, even if the page height changed.
export function useFooterReturn() {
  const key = useRouterState({ select: (s) => s.resolvedLocation?.state.__TSR_key });
  const positions = useRef(new Map<string, { href: string; top: number }>());
  useLayoutEffect(() => {
    if (!key) return;
    const saved = positions.current.get(key);
    if (!saved) return;
    const frame = requestAnimationFrame(() => {
      positions.current.delete(key);
      const links = document.querySelectorAll<HTMLAnchorElement>("footer.app-footer a");
      const link = Array.from(links).find((a) => a.href === saved.href);
      if (link) restoreLink(link, saved.top);
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);

  return (event: ReactMouseEvent<HTMLElement>) => {
    if (!key || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target instanceof Element ? event.target.closest("a") : null;
    if (!link || link.target === "_blank" || link.origin !== window.location.origin) return;
    const saved = positions.current;
    if (saved.size >= 30) saved.delete(saved.keys().next().value!);
    saved.set(key, { href: link.href, top: link.getBoundingClientRect().top });
  };
}
