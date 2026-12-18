import { useContext, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { useScoreMotion } from "@/hooks/use-score-motion";
import { AuthContext } from "@/hooks/use-auth";
import { binfluencersWindow } from "@/lib/binfluencers";
import type { BinboardPeriod } from "@/lib/binboard";

const PREFIX = "onlybins:ranking-motion:v1:";

function subscribeVisibility(listener: () => void) {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
}
const visible = () => document.visibilityState !== "hidden";
const serverVisible = () => false;

type Snapshot = { window: string; ids: string[] };
type RowGeometry = { id: string; top: number; height: number };
export type RankingMotion = { id: string; offset: number; entering: boolean };

export function rankingWindow(period: BinboardPeriod, now = new Date()) {
  return binfluencersWindow(period, now).startAt ?? "all";
}

/** Reconstruct previous row positions using the current layout, not stale pixel measurements. */
export function rankingMovements(previous: string[], rows: RowGeometry[]): RankingMotion[] {
  if (!previous.length || !rows.length) return [];
  const current = new Map(
    rows.map((row, i) => [
      row.id,
      {
        ...row,
        stride: rows[i + 1] ? rows[i + 1]!.top - row.top : row.height,
      },
    ]),
  );
  const typicalStride =
    rows.length > 1
      ? (rows[rows.length - 1]!.top - rows[0]!.top) / (rows.length - 1)
      : rows[0]!.height;
  const previousOffsets = new Map<string, number>();
  let top = rows[0]!.top;
  for (const id of previous) {
    previousOffsets.set(id, top);
    top += current.get(id)?.stride ?? typicalStride;
  }
  return rows.flatMap<RankingMotion>((row) => {
    const before = previousOffsets.get(row.id);
    if (before === undefined) return [{ id: row.id, offset: 0, entering: true }];
    const offset = before - row.top;
    return Math.abs(offset) >= 1 ? [{ id: row.id, offset, entering: false }] : [];
  });
}

function readSnapshot(key: string, privateView: boolean): Snapshot | null {
  try {
    const data: unknown = JSON.parse(
      (privateView ? sessionStorage : localStorage).getItem(key) ?? "null",
    );
    if (!data || typeof data !== "object") return null;
    const candidate = data as Partial<Snapshot>;
    if (
      typeof candidate.window !== "string" ||
      !Array.isArray(candidate.ids) ||
      !candidate.ids.every((id) => typeof id === "string") ||
      new Set(candidate.ids).size !== candidate.ids.length
    )
      return null;
    return { window: candidate.window, ids: candidate.ids };
  } catch {
    return null;
  }
}

/**
 * Persist only the last displayed row order per account, board and period on this device.
 * Private admin rankings are remembered for the tab session only.
 * The final DOM order is always authoritative; visual movement never alters ranking or tab order.
 */
export function useRankingMotion<T extends HTMLElement = HTMLOListElement>(
  board: string,
  windowKey: string,
  ids: readonly string[] | undefined,
  settled: boolean,
  privateView = false,
  revision = 0,
) {
  const auth = useContext(AuthContext);
  const owner = auth?.user?.id ?? "guest";
  const ready = auth?.ready ?? true;
  const list = useRef<T>(null);
  const pageVisible = useSyncExternalStore(subscribeVisibility, visible, serverVisible);
  const signature = ids === undefined ? undefined : JSON.stringify(ids);

  useLayoutEffect(() => {
    if (!ready || !settled || !pageVisible || signature === undefined) return;
    const next: string[] = JSON.parse(signature);
    const key = PREFIX + encodeURIComponent(owner) + ":" + board;
    const previous = readSnapshot(key, privateView);
    // A list not yet committed (or a mismatched placeholder) is not a viewed ranking.
    const nodes = Array.from(list.current?.children ?? []) as HTMLElement[];
    if (
      next.length &&
      (nodes.length !== next.length ||
        nodes.some((node, index) => node.dataset["rankingId"] !== next[index]))
    )
      return;

    try {
      (privateView ? sessionStorage : localStorage).setItem(
        key,
        JSON.stringify({ window: windowKey, ids: next }),
      );
    } catch {
      // Private browsing/storage restrictions must never prevent viewing a ranking.
    }
    if (
      !previous ||
      previous.window !== windowKey ||
      JSON.stringify(previous.ids) === signature ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
      !nodes.length ||
      typeof nodes[0]!.animate !== "function"
    )
      return;

    const geometry = nodes.map((node, index) => {
      const rect = node.getBoundingClientRect();
      return { id: next[index]!, top: rect.top, height: rect.height };
    });
    if (!geometry.some((row) => row.height > 0)) return;
    const movements = rankingMovements(previous.ids, geometry);
    const byId = new Map(nodes.map((node) => [node.dataset["rankingId"], node]));
    const animations: { node: HTMLElement; animation: Animation }[] = [];
    // Keep extreme changes from sending cards across several screens.
    const maxTravel = Math.max(160, window.innerHeight || 600);
    for (const movement of movements) {
      const node = byId.get(movement.id);
      if (!node) continue;
      const offset = Math.max(-maxTravel, Math.min(maxTravel, movement.offset));
      const frames = movement.entering
        ? [
            { opacity: 0, transform: "translateY(8px)" },
            { opacity: 1, transform: "none" },
          ]
        : [{ transform: `translateY(${offset}px)` }, { transform: "none" }];
      node.dataset["rankingMoving"] = offset > 0 ? "up" : "other";
      const animation = node.animate(frames, {
        delay: 80,
        duration: movement.entering ? 300 : 550,
        easing: "cubic-bezier(.2,.75,.25,1)",
        fill: "both",
      });
      animations.push({ node, animation });
    }
    // Remove completed effects so later layout changes and navigation never retain a transform.
    function finish({ node, animation }: (typeof animations)[number]) {
      animation.cancel();
      delete node.dataset["rankingMoving"];
    }
    for (const entry of animations) entry.animation.onfinish = () => finish(entry);
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const stop = () => {
      for (const entry of animations) finish(entry);
    };
    const preferenceChanged = (event: MediaQueryListEvent) => {
      if (event.matches) stop();
    };
    media?.addEventListener?.("change", preferenceChanged);
    return () => {
      stop();
      media?.removeEventListener?.("change", preferenceChanged);
    };
  }, [board, windowKey, signature, settled, owner, ready, pageVisible, privateView]);

  useScoreMotion(list, board, windowKey, revision, settled, privateView);
  return list;
}
