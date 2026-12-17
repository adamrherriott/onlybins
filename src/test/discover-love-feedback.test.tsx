import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DiscoverVoting } from "@/components/discover-voting";

const fixture = vi.hoisted(() => ({ queue: vi.fn(), vote: vi.fn(), haptic: vi.fn() }));
vi.mock("@/lib/haptics", () => ({ triggerHaptic: fixture.haptic }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/bin/test">{children}</a>,
  useNavigate: () => vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/voting.functions", () => ({
  getVotingQueue: fixture.queue,
  submitVote: fixture.vote,
}));
vi.mock("@/components/onlybins", () => ({
  Loading: () => <p>Loading</p>,
  ErrorState: ({ message }: { message: string }) => <p role="alert">{message}</p>,
}));
vi.mock("@/components/speed-dating", () => ({ DateInvitation: () => null }));

const bin = {
  id: "test-bin",
  title: "Test bin",
  city: "London",
  country: "UK",
  category: "recycling",
  image_path: "test.webp",
  imageUrl: "/test.webp",
};

function mount() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <DiscoverVoting userId="test-member" />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  fixture.queue.mockReset();
  fixture.vote.mockReset();
  fixture.haptic.mockReset();
  fixture.queue.mockResolvedValue([bin]);
  // jsdom has no Web Animations API. The real swipe hook still saves the vote.
  HTMLElement.prototype.animate = vi.fn(() => ({
    finished: Promise.resolve(),
    cancel: vi.fn(),
  })) as unknown as typeof HTMLElement.prototype.animate;
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Discover Love feedback", () => {
  it.each([
    ["Love", "saved", "Love saved.", true],
    ["Love", "already-voted", "Your earlier vote is already saved.", false],
    ["Pass", "saved", "Pass saved.", false],
  ] as const)(
    "shows a heart only for a newly saved Love (%s, %s)",
    async (label, status, message, heart) => {
      fixture.vote.mockResolvedValue({ status });
      const { container } = mount();
      const button = await screen.findByRole("button", { name: label });
      expect(container.querySelector(".liquid-heart")).toBeNull();
      fireEvent.click(button);
      await screen.findByText(message);
      expect(!!container.querySelector(".liquid-heart")).toBe(heart);
      expect(fixture.haptic).toHaveBeenCalledTimes(status === "saved" ? 1 : 0);
      if (status === "saved") expect(fixture.haptic).toHaveBeenCalledWith(label.toLowerCase());
      expect(fixture.vote).toHaveBeenCalledWith({
        data: { binId: bin.id, decision: label.toLowerCase() },
      });
    },
  );

  it("does not celebrate an unsuccessful vote", async () => {
    fixture.vote.mockRejectedValue(new Error("Network error"));
    const { container } = mount();
    fireEvent.click(await screen.findByRole("button", { name: "Love" }));
    await screen.findByRole("alert");
    expect(container.querySelector(".liquid-heart")).toBeNull();
    expect(screen.getByText(bin.title)).toBeVisible();
    expect(fixture.haptic).not.toHaveBeenCalled();
  });
});
