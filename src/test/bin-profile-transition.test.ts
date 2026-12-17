import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  binPhotoTransitionName,
  canAnimateBinProfile,
  defaultBinProfileTransition,
  discoverProfileState,
  discoverOriginForRenderedBin,
  isDiscoverProfilePair,
  matchingDiscoverProfile,
} from "@/lib/bin-profile-transition";
import { removeVotedBinFromDiscoverCache } from "@/lib/discover-cache";

const id = "89bdb206-5651-495d-a066-77a225164bf0";
const otherId = "89bdb206-5651-495d-a066-77a225164bf1";
const home = { pathname: "/", state: {} };
const profile = { pathname: `/bin/${id}`, state: discoverProfileState(id) };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Discover profile transitions", () => {
  it("uses distinct, safe transition names and matches only the same bin", () => {
    expect(binPhotoTransitionName(id)).toBe(`onlybins-photo-${id}`);
    expect(binPhotoTransitionName(otherId)).not.toBe(binPhotoTransitionName(id));
    expect(binPhotoTransitionName("wrong name")).toBeUndefined();
    expect(matchingDiscoverProfile(profile.state.onlybinsDiscoverProfile, otherId)).toBeUndefined();
  });

  it("records valid intrinsic dimensions without caching image bytes or changing the URL", () => {
    const state = discoverProfileState(id, { naturalWidth: 480, naturalHeight: 600 });
    expect(state).toEqual({ onlybinsDiscoverProfile: { binId: id, width: 480, height: 600 } });
    expect(matchingDiscoverProfile(state.onlybinsDiscoverProfile, id)).toEqual(
      state.onlybinsDiscoverProfile,
    );
    expect(discoverProfileState(id, { naturalWidth: 0, naturalHeight: 600 })).toEqual(
      profile.state,
    );
    expect(matchingDiscoverProfile({ binId: id, width: -1, height: 600 }, id)).toEqual({
      binId: id,
    });
  });

  it("limits automatic motion to Discover and profiles opened from Discover, in either direction", () => {
    expect(isDiscoverProfilePair(home, profile)).toBe(true);
    expect(isDiscoverProfilePair(profile, home)).toBe(true);
    expect(isDiscoverProfilePair(undefined, profile)).toBe(false);
    expect(isDiscoverProfilePair(home, { pathname: profile.pathname, state: {} })).toBe(false);
    expect(isDiscoverProfilePair(profile, { pathname: "/map", state: {} })).toBe(false);
    expect(isDiscoverProfilePair({ pathname: "/binboard", state: {} }, profile)).toBe(false);
    expect(isDiscoverProfilePair(home, { ...profile, pathname: `/bin/${otherId}` })).toBe(false);
    expect(isDiscoverProfilePair(home, home)).toBe(false);
  });

  it("retains the outgoing photo identity while a return navigation is pending", () => {
    expect(discoverOriginForRenderedBin(id, home, profile)).toBe(
      profile.state.onlybinsDiscoverProfile,
    );
    expect(discoverOriginForRenderedBin(id, profile, home)).toBe(
      profile.state.onlybinsDiscoverProfile,
    );
    expect(discoverOriginForRenderedBin(otherId, home, profile)).toBeUndefined();
    expect(discoverOriginForRenderedBin(id, { ...profile, state: {} }, home)).toBeUndefined();
  });

  it("falls back to ordinary navigation when transitions are unavailable", () => {
    expect(canAnimateBinProfile()).toBe(false);
    expect(defaultBinProfileTransition()).toBeUndefined();
  });

  it("supports explicit navigation on browsers with only the basic transition API", () => {
    Object.defineProperty(document, "startViewTransition", { configurable: true, value: vi.fn() });
    try {
      vi.stubGlobal("CSS", { supports: () => false });
      expect(canAnimateBinProfile()).toBe(true);
      expect(defaultBinProfileTransition()).toBeUndefined();
    } finally {
      Reflect.deleteProperty(document, "startViewTransition");
    }
  });

  it("uses dedicated mobile motion even when native view transitions are supported", () => {
    Object.defineProperty(document, "startViewTransition", { configurable: true, value: vi.fn() });
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...original(query),
      matches: query === "(max-width: 767px)",
    }));
    try {
      expect(canAnimateBinProfile()).toBe(false);
    } finally {
      Reflect.deleteProperty(document, "startViewTransition");
    }
  });

  it("honours reduced motion including when the preference changes while the app is open", () => {
    Object.defineProperty(document, "startViewTransition", { configurable: true, value: vi.fn() });
    try {
      vi.stubGlobal("CSS", { supports: () => true });
      const defaultTransition = defaultBinProfileTransition();
      const choose = defaultTransition?.types;
      expect(typeof choose).toBe("function");
      const from = {
        ...home,
        href: "/",
        search: {},
        searchStr: "",
        hash: "",
        publicHref: "/",
        external: false,
        state: { __TSR_index: 0 },
      };
      const to = {
        ...profile,
        href: profile.pathname,
        search: {},
        searchStr: "",
        hash: "",
        publicHref: profile.pathname,
        external: false,
        state: { ...profile.state, __TSR_index: 1 },
      };
      const change = {
        fromLocation: from,
        toLocation: to,
        pathChanged: true,
        hrefChanged: true,
        hashChanged: false,
      };
      if (typeof choose !== "function") throw new Error("Expected typed transition selector");
      expect(choose(change)).toEqual(["bin-profile"]);
      expect(choose({ ...change, fromLocation: to, toLocation: from })).toEqual(["bin-profile"]);
      expect(choose({ ...change, toLocation: { ...to, state: { __TSR_index: 1 } } })).toBe(false);
      const match = window.matchMedia("(prefers-reduced-motion: reduce)");
      vi.spyOn(window, "matchMedia").mockReturnValue({ ...match, matches: true });
      expect(canAnimateBinProfile()).toBe(false);
      expect(choose(change)).toBe(false);
    } finally {
      Reflect.deleteProperty(document, "startViewTransition");
    }
  });
});

describe("Returning to Discover after a confirmed profile vote", () => {
  it("removes the voted bin from all of this user's cached queues only", async () => {
    const client = new QueryClient();
    const bins = [
      { id, title: "One" },
      { id: otherId, title: "Two" },
    ];
    const first = ["discover-voting", "me", "seed-one"];
    const second = ["discover-voting", "me", "seed-two"];
    const anotherUser = ["discover-voting", "someone-else", "seed"];
    client.setQueryData(first, bins);
    client.setQueryData(second, [...bins].reverse());
    client.setQueryData(anotherUser, bins);
    await removeVotedBinFromDiscoverCache(client, "me", id);
    expect(client.getQueryData(first)).toEqual([bins[1]]);
    expect(client.getQueryData(second)).toEqual([bins[1]]);
    expect(client.getQueryData(anotherUser)).toEqual(bins);
    expect(client.getQueryState(first)?.isInvalidated).toBe(true);
    client.clear();
  });
});
