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
