import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DiscoverVoting } from "@/components/discover-voting";

const fixture = vi.hoisted(() => ({
  queue: vi.fn(),
  vote: vi.fn(),
  haptic: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock("@/lib/haptics", () => ({ triggerHaptic: fixture.haptic }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/bin/test">{children}</a>,
  useNavigate: () => fixture.navigate,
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
  fixture.navigate.mockReset();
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

describe("Discover next-card preview", () => {
  const next = { ...bin, id: "next-bin", title: "Next bin", imageUrl: "/next.webp" };
  const third = { ...bin, id: "third-bin", title: "Third bin", imageUrl: "/third.webp" };
  const fourth = { ...bin, id: "fourth-bin", title: "Fourth bin", imageUrl: "/fourth.webp" };

  it("only renders the next image, hides preview controls, and promotes the same image after saving", async () => {
    fixture.queue
      .mockResolvedValueOnce([bin, next, third, fourth])
      .mockResolvedValue([next, third, fourth]);
    let confirm!: (result: { status: string }) => void;
    fixture.vote.mockReturnValue(
      new Promise((resolve) => {
        confirm = resolve;
      }),
    );
    const { container } = mount();
    const button = await screen.findByRole("button", { name: "Love" });
    const upcoming = container.querySelector<HTMLImageElement>('img[src="/next.webp"]')!;
    expect(upcoming).not.toBeNull();
    expect(upcoming.getAttribute("alt")).toBe("");
    expect(upcoming.closest("article")).toHaveAttribute("aria-hidden", "true");
    expect(upcoming.closest("article")).not.toHaveAttribute("tabindex");
    expect(upcoming.style.opacity).toBe("0.45");
    expect(container.querySelector('img[src="/third.webp"]')).toBeNull();
    expect(container.querySelectorAll(".voting-stack-card")).toHaveLength(3);
    fireEvent.click(button);
    await waitFor(() => expect(fixture.vote).toHaveBeenCalledTimes(1));
    expect(screen.getByText(bin.title)).toBeVisible();
    expect(screen.queryByText(next.title)).toBeNull();
    await act(async () => confirm({ status: "saved" }));
    await screen.findByText(next.title);
    expect(screen.getByAltText(next.title)).toBe(upcoming);
    expect(upcoming.style.opacity).toBe("");
    expect(upcoming.closest("article")).not.toHaveAttribute("aria-hidden");
    expect(container.querySelector('img[src="/third.webp"]')).not.toBeNull();
    expect(container.querySelector('img[src="/fourth.webp"]')).toBeNull();
  });

  it("keeps the deck backing when the next photo fails and shows a fallback when it becomes active", async () => {
    fixture.queue.mockResolvedValueOnce([bin, next]).mockResolvedValue([next]);
    fixture.vote.mockResolvedValue({ status: "saved" });
    const { container } = mount();
    const button = await screen.findByRole("button", { name: "Pass" });
    const upcoming = container.querySelector<HTMLImageElement>('img[src="/next.webp"]')!;
    fireEvent.error(upcoming);
    expect(container.querySelector('img[src="/next.webp"]')).toBeNull();
    expect(container.querySelector(".voting-stack-card")).not.toBeNull();
    fireEvent.click(button);
    await screen.findByText(next.title);
    expect(screen.getByText("Photo unavailable")).toBeVisible();
    expect(container.querySelector(".voting-stack-card")).toBeNull();
  });
});

describe("Opening the bin profile from Discover", () => {
  it("names only the active photo and passes the bin and intrinsic dimensions to navigation", async () => {
    const next = { ...bin, id: "next-bin", imageUrl: "/next.webp" };
    fixture.queue.mockResolvedValue([bin, next]);
    const { container } = mount();
    const photo = await screen.findByAltText(bin.title);
    Object.defineProperties(photo, {
      naturalWidth: { value: 480 },
      naturalHeight: { value: 600 },
    });
    expect(photo.style.viewTransitionName).toBe("onlybins-photo-test-bin");
    expect(
      container.querySelector<HTMLImageElement>('img[src="/next.webp"]')?.style.viewTransitionName,
    ).toBe("");
    const card = photo.closest("article")!;
    fireEvent.click(card);
    expect(fixture.navigate).toHaveBeenCalledWith({
      to: "/bin/$id",
      params: { id: bin.id },
      state: { onlybinsDiscoverProfile: { binId: bin.id, width: 480, height: 600 } },
      viewTransition: false,
    });
    fireEvent.keyDown(card, { key: "Enter" });
    expect(fixture.navigate).toHaveBeenCalledTimes(2);
    expect(fixture.vote).not.toHaveBeenCalled();
  });
});
