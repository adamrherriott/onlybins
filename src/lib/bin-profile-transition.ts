import type { HistoryState } from "@tanstack/react-router";
import type { ViewTransitionOptions } from "@tanstack/router-core";

export type DiscoverProfileEntry = {
  binId: string;
  width?: number;
  height?: number;
};

declare module "@tanstack/history" {
  interface HistoryState {
    onlybinsDiscoverProfile?: DiscoverProfileEntry;
  }
}

/** Use a bin-specific name so a voted bin never morphs into a different one. */
export function binPhotoTransitionName(id: string): string | undefined {
  return /^[a-zA-Z0-9_-]+$/.test(id) ? `onlybins-photo-${id}` : undefined;
}

export function discoverProfileState(
  binId: string,
  photo?: Pick<HTMLImageElement, "naturalWidth" | "naturalHeight"> | null,
): HistoryState {
  const width = photo?.naturalWidth;
  const height = photo?.naturalHeight;
  return {
    onlybinsDiscoverProfile: {
      binId,
      ...(validDimension(width) && validDimension(height) ? { width, height } : {}),
    },
  };
}

function validDimension(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 32768;
}

export function matchingDiscoverProfile(
  entry: DiscoverProfileEntry | undefined,
  binId: string,
): DiscoverProfileEntry | undefined {
  if (entry?.binId !== binId) return undefined;
  return {
    binId,
    ...(validDimension(entry.width) && validDimension(entry.height)
      ? { width: entry.width, height: entry.height }
      : {}),
  };
}

/** Follow the existing compact OnlyBins layout breakpoint. */
export function isCompactProfileLayout(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
}

/** Native desktop transitions; compact screens use the explicit photo motion. */
export function canAnimateBinProfile(): boolean {
  return (
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function" &&
    !isCompactProfileLayout() &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

type TransitionLocation = { pathname: string; state: HistoryState };

/** While a destination is loading, keep the outgoing photo named for its snapshot. */
export function discoverOriginForRenderedBin(
  id: string,
  current: TransitionLocation,
  resolved?: TransitionLocation,
): DiscoverProfileEntry | undefined {
  const path = `/bin/${encodeURIComponent(id)}`;
  const location =
    current.pathname.replace(/\/$/, "") === path
      ? current
      : resolved?.pathname.replace(/\/$/, "") === path
        ? resolved
        : undefined;
  return location?.state.onlybinsDiscoverProfile;
}

function isDiscoverOriginProfile(location: TransitionLocation): boolean {
  const entry = location.state.onlybinsDiscoverProfile;
  return (
    typeof entry?.binId === "string" &&
    location.pathname.replace(/\/$/, "") === `/bin/${encodeURIComponent(entry.binId)}`
  );
}

/** A history entry records the origin without altering shareable public URLs. */
export function isDiscoverProfilePair(
  from: TransitionLocation | undefined,
  to: TransitionLocation,
): boolean {
  if (!from) return false;
  return (
    (from.pathname === "/" && isDiscoverOriginProfile(to)) ||
    (to.pathname === "/" && isDiscoverOriginProfile(from))
  );
}

/**
 * Typed transitions let browser Back/Forward animate only this route pair.
 * Older browsers get explicit in-app transitions or ordinary navigation.
 */
export function defaultBinProfileTransition(): ViewTransitionOptions | undefined {
  if (
    typeof window === "undefined" ||
    typeof document.startViewTransition !== "function" ||
    !window.CSS?.supports?.("selector(:active-view-transition-type(a))")
  ) {
    return undefined;
  }
  return {
    types: ({ fromLocation, toLocation }) =>
      canAnimateBinProfile() && isDiscoverProfilePair(fromLocation, toLocation)
        ? ["bin-profile"]
        : false,
  };
}

export type LinkedProfileEntry = {
  binId: string;
  origin: string;
  source: string;
  width?: number;
  height?: number;
};

declare module "@tanstack/history" {
  interface HistoryState {
    onlybinsLinkedProfile?: LinkedProfileEntry;
  }
}

export function linkedSourcePhoto(binId: string, source: string): HTMLImageElement | undefined {
  if (typeof document === "undefined") return undefined;
  for (const element of document.querySelectorAll<HTMLElement>(
    "[data-linked-bin][data-linked-source]",
  )) {
    if (element.dataset["linkedBin"] !== binId || element.dataset["linkedSource"] !== source)
      continue;
    const image = element.querySelector("img");
    if (image && image.getBoundingClientRect().width > 0) return image;
  }
  return undefined;
}

export function linkedProfileState(binId: string, origin: string, source: string): HistoryState {
  const photo = linkedSourcePhoto(binId, source);
  const width = photo?.naturalWidth;
  const height = photo?.naturalHeight;
  return {
    onlybinsLinkedProfile: {
      binId,
      origin,
      source,
      ...(validDimension(width) && validDimension(height) ? { width, height } : {}),
    },
  };
}

function linkedEntry(location: TransitionLocation): LinkedProfileEntry | undefined {
  const entry = location.state.onlybinsLinkedProfile;
  if (
    !entry ||
    typeof entry.binId !== "string" ||
    typeof entry.origin !== "string" ||
    !entry.origin.startsWith("/") ||
    entry.origin.startsWith("//") ||
    typeof entry.source !== "string" ||
    location.pathname.replace(/\/$/, "") !== `/bin/${encodeURIComponent(entry.binId)}`
  )
    return undefined;
  if (
    (entry.width === undefined && entry.height === undefined) ||
    (validDimension(entry.width) && validDimension(entry.height))
  )
    return entry;
  return { binId: entry.binId, origin: entry.origin, source: entry.source };
}

export function linkedProfilePair(from: TransitionLocation | undefined, to: TransitionLocation) {
  if (!from) return undefined;
  const target = linkedEntry(to);
  const origin = linkedEntry(from);
  if (target && target.origin === from.pathname)
    return { entry: target, direction: "open" as const };
  if (origin && origin.origin === to.pathname)
    return { entry: origin, direction: "return" as const };
  return undefined;
}

export function linkedOriginForRenderedBin(
  id: string,
  current: TransitionLocation,
  resolved?: TransitionLocation,
) {
  const entry = linkedEntry(current) ?? (resolved ? linkedEntry(resolved) : undefined);
  return entry?.binId === id ? entry : undefined;
}
