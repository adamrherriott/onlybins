import { describe, expect, it } from "vitest";
import { keyDecision, rankDiscoverBins, swipeDecision } from "@/lib/voting";

describe("Discover decisions", () => {
  it("maps a right swipe to Love", () => {
    expect(swipeDecision(100, 10)).toBe("love");
  });
  it("maps a left swipe to Pass", () => {
    expect(swipeDecision(-100, 10)).toBe("pass");
  });
  it("uses the release direction after reversing a drag", () => {
    expect(swipeDecision(-85, 0)).toBe("pass");
  });
  it("snaps a short release back without a vote", () => {
    expect(swipeDecision(79, 0)).toBeNull();
  });
  it("does not vote from taps or vertical scrolling", () => {
    expect(swipeDecision(20, 0)).toBeNull();
    expect(swipeDecision(90, 110)).toBeNull();
  });
  it("maps right arrow to Love", () => {
    expect(keyDecision("ArrowRight")).toBe("love");
  });
  it("maps left arrow to Pass", () => {
    expect(keyDecision("ArrowLeft")).toBe("pass");
  });
  it("ignores unrelated keys", () => {
    expect(keyDecision("Tab")).toBeNull();
  });
});

describe("Discover session order", () => {
  const bins = Array.from({ length: 125 }, (_, index) => ({ id: String(index) }));

  it("keeps the same relative order when refreshed after voting", async () => {
    const order = await rankDiscoverBins(bins, "session-one");
    const voted = order[0];
    expect(voted).toBeDefined();
    const refreshed = bins.filter((bin) => bin !== voted).reverse();
    expect(await rankDiscoverBins(refreshed, "session-one")).toEqual(order.slice(1));
  });

  it("considers the whole collection and changes the order for a fresh session", async () => {
    const first = await rankDiscoverBins(bins, "session-one");
    const second = await rankDiscoverBins(bins, "session-two");
    expect(first).toHaveLength(bins.length);
    expect(new Set(first)).toEqual(new Set(bins));
    expect(first.slice(0, 40).some((bin) => Number(bin.id) >= 100)).toBe(true);
    expect(second).not.toEqual(first);
  });
});
