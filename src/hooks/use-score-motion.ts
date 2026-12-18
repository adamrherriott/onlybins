import { useContext, useLayoutEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { AuthContext } from "@/hooks/use-auth";

const prefix = "onlybins:score-motion:v1:";
const duration = 550;
const formatters = new Map<number, Intl.NumberFormat>();
const subscribe = (listener: () => void) => {
  document.addEventListener("visibilitychange", listener);
  return () => document.removeEventListener("visibilitychange", listener);
};
const visible = () => document.visibilityState !== "hidden";
const serverVisible = () => false;

export function formatScore(value: number, digits = 0, suffix = "") {
  const rounded = Number(value.toFixed(digits));
  let formatter = formatters.get(digits);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-GB", { maximumFractionDigits: digits });
    formatters.set(digits, formatter);
  }
  return formatter.format(Object.is(rounded, -0) ? 0 : rounded) + suffix;
}
export function scoreAt(from: number, to: number, fraction: number) {
  const t = Math.max(0, Math.min(1, fraction));
  return from + (to - from) * (1 - Math.pow(1 - t, 3));
}

type Snapshot = { window: string; scores: Record<string, number> };
function read(key: string, privateView: boolean): Snapshot | undefined {
  try {
    const raw = JSON.parse((privateView ? sessionStorage : localStorage).getItem(key) ?? "null");
    if (!raw || typeof raw.window !== "string" || !raw.scores || typeof raw.scores !== "object")
      return;
    return {
      window: raw.window,
      scores: Object.fromEntries(
        Object.entries(raw.scores).filter(
          ([, value]) => typeof value === "number" && Number.isFinite(value),
        ),
      ) as Record<string, number>,
    };
  } catch {
    return;
  }
}

/** One animation frame loop and one storage snapshot for a whole board/section. */
export function useScoreMotion(
  root: RefObject<HTMLElement | null>,
  scope: string,
  windowKey: string,
  revision: number,
  settled: boolean,
  privateView = false,
  retainOthers = false,
) {
  const auth = useContext(AuthContext);
  const owner = auth?.user?.id ?? "guest";
  const ready = auth?.ready ?? true;
  const pageVisible = useSyncExternalStore(subscribe, visible, serverVisible);

  useLayoutEffect(() => {
    if (!ready || !settled || !pageVisible || !root.current) return;
    const key = prefix + encodeURIComponent(owner) + ":" + scope;
    const previous = read(key, privateView);
    const prior = previous?.window === windowKey ? previous.scores : {};
    const entries = Array.from(root.current.querySelectorAll<HTMLElement>("[data-score-id]"))
      .map((node) => ({
        node,
        id: JSON.stringify([
          node.closest<HTMLElement>("[data-ranking-id]")?.dataset["rankingId"] ?? "",
          node.dataset["scoreId"],
        ]),
        value: Number(node.dataset["scoreValue"]),
        digits: Number(node.dataset["scoreDigits"] ?? 0),
        suffix: node.dataset["scoreSuffix"] ?? "",
        visual: node.querySelector<HTMLElement>("[data-score-visual]"),
      }))
      .filter((entry) => Number.isFinite(entry.value));
    if (!entries.length) return;
    const current = Object.fromEntries(entries.map((entry) => [entry.id, entry.value]));
    const values = retainOthers
      ? Object.fromEntries(
          [
            ...Object.entries(prior).filter(([id]) => !Object.hasOwn(current, id)),
            ...Object.entries(current),
          ].slice(-300),
        )
      : current;
    try {
      (privateView ? sessionStorage : localStorage).setItem(
        key,
        JSON.stringify({ window: windowKey, scores: values }),
      );
    } catch {
      /* No storage must never block the display. */
    }
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (media?.matches) return;
    const changing = entries.filter(
      (entry) => entry.visual && Object.hasOwn(prior, entry.id) && prior[entry.id] !== entry.value,
    );
    if (!changing.length) return;
    // The actual values remain available to assistive technology; only the decorative layer changes.
    for (const entry of changing) {
      entry.visual!.textContent = formatScore(prior[entry.id]!, entry.digits, entry.suffix);
      entry.node.dataset["scoreAnimating"] = "";
    }
    let frame = 0;
    let start: number | undefined;
    let stopped = false;
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(frame);
      for (const entry of changing) {
        delete entry.node.dataset["scoreAnimating"];
        entry.visual!.textContent = "";
      }
    };
    const tick = (now: number) => {
      if (stopped) return;
      start ??= now;
      const fraction = (now - start) / duration;
      if (fraction >= 1) {
        stop();
        return;
      }
      for (const entry of changing) {
        const formatted = formatScore(
          scoreAt(prior[entry.id]!, entry.value, fraction),
          entry.digits,
          entry.suffix,
        );
        if (entry.visual!.textContent !== formatted) entry.visual!.textContent = formatted;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const preferenceChanged = (event: MediaQueryListEvent) => {
      if (event.matches) stop();
    };
    media?.addEventListener?.("change", preferenceChanged);
    return () => {
      stop();
      media?.removeEventListener?.("change", preferenceChanged);
    };
  }, [
    root,
    scope,
    windowKey,
    revision,
    settled,
    privateView,
    retainOthers,
    owner,
    ready,
    pageVisible,
  ]);
}

export function useScoreGroup<T extends HTMLElement = HTMLDivElement>(
  scope: string,
  revision: number,
  settled: boolean,
  privateView = false,
  windowKey = "all",
  retainOthers = false,
) {
  const ref = useRef<T>(null);
  useScoreMotion(ref, scope, windowKey, revision, settled, privateView, retainOthers);
  return ref;
}
