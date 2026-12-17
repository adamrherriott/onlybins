import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { newestBadgesFirst } from "@/lib/achievement-order";
import { BadgeCollection, EngagementActivity, type Badge } from "@/components/achievements";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), success: vi.fn(), haptic: vi.fn(), userId: "" }));
vi.mock("@/lib/engagement", () => ({ engagementRpc: mocks.rpc }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: mocks.userId } }) }));
vi.mock("@/lib/haptics", () => ({ triggerAchievementHaptic: mocks.haptic }));
vi.mock("sonner", () => ({ toast: { success: mocks.success } }));
vi.mock("@/components/achievement-sharing", () => ({ AchievementSharing: () => null }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/profile/test">{children}</a>,
}));

function badge(slug: string, earned: string | null, extras: Partial<Badge> = {}): Badge {
  return {
    slug,
    name: slug,
    description: "Description for " + slug,
    symbol: "heart",
    goal: 1,
    progress: earned ? 1 : 0,
    earned,
    new: false,
    historical: false,
    ...extras,
  };
}
const older = badge("Older", "2026-11-15T10:00:00Z");
const newest = badge("Newest", "2026-12-17T10:15:00Z");
const tied = badge("Same date", newest.earned);
const lockedA = badge("Locked first", null);
const lockedB = badge("Locked second", null);

function mount(content: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{content}</QueryClientProvider>);
  return client;
}
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("achievement ordering and reveal", () => {
  it("sorts earned awards newest first, preserves ties and unearned ordering without mutating cached data", () => {
    const input = [older, lockedA, newest, tied, lockedB];
    expect(newestBadgesFirst(input)).toEqual([newest, tied, older, lockedA, lockedB]);
    expect(input).toEqual([older, lockedA, newest, tied, lockedB]);
  });

  it("shows latest awards first in the account and keeps locked progress below", async () => {
    mocks.userId = "ordering-member";
    mocks.rpc.mockResolvedValue([older, lockedA, newest, lockedB]);
    mount(<BadgeCollection username="test" />);
    await screen.findByRole("heading", { name: "Newest", level: 3 });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Newest",
      "Older",
      "Locked first",
      "Locked second",
    ]);
    expect(screen.getAllByRole("progressbar")).toHaveLength(2);
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("leaves public badge order and visibility unchanged", async () => {
    mocks.userId = "public-member";
    mocks.rpc.mockResolvedValue({ badges: [older, newest] });
    mount(<BadgeCollection username="test" publicView />);
    await screen.findByRole("heading", { name: "Newest", level: 3 });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Older",
      "Newest",
    ]);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("celebrates a confirmed new award once with its real badge, description and existing View action", async () => {
    mocks.userId = "single-member";
    const award = { ...newest, new: true };
    let pending = true;
    mocks.rpc.mockImplementation(async (name) => {
      if (name === "ob_my_badges") return [older, { ...award, new: pending }, lockedA];
      if (name === "ob_seen_badge") pending = false;
      return null;
    });
    const client = mount(<EngagementActivity />);
    await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
    const [title, options] = mocks.success.mock.calls[0]!;
    expect(title).toBe("Achievement unlocked!");
    expect(options.className).toBe("ob-achievement-toast");
    expect(options.action.label).toBe("View");
    const preview = render(
      <>
        {options.icon}
        {options.description}
      </>,
    );
    expect(preview.container.querySelector(".ob-achievement-mark svg")).toBeInTheDocument();
    expect(preview.container.querySelectorAll(".ob-achievement-halo")).toHaveLength(2);
    expect(screen.getByText(newest.description)).toBeInTheDocument();
    expect(mocks.haptic).toHaveBeenCalledExactlyOnceWith(mocks.userId, [award]);
    expect(mocks.rpc).toHaveBeenCalledWith("ob_seen_badge", { p_slug: award.slug });
    await waitFor(() =>
      expect(client.getQueryData<Badge[]>(["my-badges", mocks.userId])?.[1]?.new).toBe(false),
    );
    // A stale refetch cannot replay the award even if its seen flag is delayed.
    await act(async () => {
      client.setQueryData(["my-badges", mocks.userId], [award]);
    });
    await waitFor(() =>
      expect(
        mocks.rpc.mock.calls.filter(([name]) => name === "ob_seen_badge").length,
      ).toBeGreaterThan(1),
    );
    expect(mocks.success).toHaveBeenCalledOnce();
    expect(mocks.haptic).toHaveBeenCalledOnce();
  });

  it("groups multiple new awards and chooses the latest, without celebrating historical or locked badges", async () => {
    mocks.userId = "batch-member";
    let data = [
      { ...older, new: true },
      { ...newest, new: true },
      { ...tied, historical: true, new: true },
      { ...lockedA, new: true },
    ];
    mocks.rpc.mockImplementation(async (name, args) => {
      if (name === "ob_my_badges") return data;
      if (name === "ob_seen_badge")
        data = data.map((b) => (b.slug === args.p_slug ? { ...b, new: false } : b));
      return null;
    });
    mount(<EngagementActivity />);
    await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
    const [title, options] = mocks.success.mock.calls[0]!;
    expect(title).toBe("2 new achievements!");
    render(<>{options.description}</>);
    expect(screen.getByText("Newest")).toBeInTheDocument();
    expect(mocks.haptic).toHaveBeenCalledExactlyOnceWith(mocks.userId, [
      { ...newest, new: true },
      { ...older, new: true },
    ]);
    expect(mocks.rpc).not.toHaveBeenCalledWith("ob_seen_badge", { p_slug: lockedA.slug });
  });
});
