import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DateInvitation, SpeedDating } from "@/components/speed-dating";

const fixture = vi.hoisted(() => ({
  rpc: vi.fn(),
  haptic: vi.fn(),
  user: { id: "test-member", email_confirmed_at: "verified" } as {
    id: string;
    email_confirmed_at: string | null;
  } | null,
}));
vi.mock("@/lib/haptics", () => ({ triggerHaptic: fixture.haptic }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ ready: true, user: fixture.user }) }));
vi.mock("@/lib/engagement", () => ({ engagementRpc: fixture.rpc }));
vi.mock("@/components/account-agreement", () => ({
  AccountAgreementGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      const select = {
        select: () => select,
        eq: () => select,
        neq: () => select,
        order: () => select,
        limit: async () => ({ data: [], error: null }),
      };
      return select;
    },
  },
}));
const initial = {
  used: 0,
  limit: 20,
  day: "2026-12-14",
  state: "ready",
  token: "offer-1",
  reset: new Date(Date.now() + 60000).toISOString(),
  sides: [
    { id: "a", title: "First bin", city: "London", country: "UK" },
    { id: "b", title: "Second bin", city: "Paris", country: "France" },
  ],
};
function mount(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    ...render(<QueryClientProvider client={client}>{children}</QueryClientProvider>),
    client,
  };
}
beforeEach(() => {
  fixture.rpc.mockReset();
  fixture.haptic.mockReset();
  fixture.user = { id: "test-member", email_confirmed_at: "verified" };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("Speed Dating", () => {
  it("reserves both date cards until the server returns the first pair", async () => {
    let resolveDates!: (data: typeof initial) => void;
    fixture.rpc.mockReturnValue(
      new Promise((resolve) => {
        resolveDates = resolve;
      }),
    );
    const { container } = mount(<SpeedDating />);
    expect(screen.getByRole("status")).toHaveTextContent("Finding your dates…");
    expect(container.querySelectorAll("[data-loading-skeleton] .date-card")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Pick First bin" })).toBeNull();
    await waitFor(() => expect(fixture.rpc).toHaveBeenCalled());
    await act(async () => resolveDates(initial));
    expect(await screen.findByRole("button", { name: "Pick First bin" })).toBeEnabled();
    expect(container.querySelector("[data-loading-skeleton]")).toBeNull();
  });

  it.each([
    ["First bin", "a", "Second bin"],
    ["Second bin", "b", "First bin"],
  ])("celebrates the saved choice of %s, then reveals the next date", async (name, pick, other) => {
    const next = {
      ...initial,
      used: 1,
      accepted: true,
      token: "offer-2",
      sides: [initial.sides[1], { id: "c", title: "Third bin", city: "Bath", country: "UK" }],
    };
    let resolveVote!: (data: typeof next) => void;
    const response = new Promise<typeof next>((resolve) => {
      resolveVote = resolve;
    });
    fixture.rpc.mockResolvedValueOnce(initial).mockReturnValueOnce(response);
    const { container, client } = mount(<SpeedDating />);
    const chosen = await screen.findByRole("button", { name: "Pick " + name });
    const passed = screen.getByRole("button", { name: "Pick " + other });
    const chosenCard = chosen.closest("article")!;
    const passedCard = passed.closest("article")!;
    expect(container.querySelector(".liquid-heart")).toBeNull();
    fireEvent.click(chosen);
    fireEvent.click(passed);
    await waitFor(() => expect(chosen).toBeDisabled());
    expect(passed).toBeDisabled();
    expect(chosen).toHaveAttribute("data-vote-pending", "true");
    expect(chosen).toHaveAttribute("aria-busy", "true");
    expect(passed).not.toHaveAttribute("data-vote-pending");
    expect(screen.getByText("Saving your pick…")).toBeVisible();
    expect(container.querySelector("[data-date-result]")).toBeNull();
    expect(fixture.haptic).not.toHaveBeenCalled();
    await waitFor(() => expect(fixture.rpc).toHaveBeenCalledTimes(2));

    await act(async () => resolveVote(next));
    await waitFor(() => expect(chosenCard).toHaveAttribute("data-date-result", "chosen"));
    expect(passedCard).toHaveAttribute("data-date-result", "passed");
    expect(chosenCard.querySelector(".date-winner-heart .liquid-heart")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(passedCard.querySelector(".date-winner-heart")).toBeNull();
    expect(chosen).toHaveTextContent("Picked!");
    expect(chosen).not.toHaveAttribute("data-vote-pending");
    expect(screen.queryByText("Saving your pick…")).toBeNull();
    expect(chosen).toBeDisabled();
    expect(passed).toBeDisabled();
    expect(screen.getByText("You picked " + name + ".")).toBeInTheDocument();
    expect(screen.getByText("19 left today")).toBeVisible();
    expect(client.getQueryData(["speed-dating", "test-member"])).toEqual(next);
    expect(screen.queryByRole("button", { name: "Pick Third bin" })).toBeNull();
    fireEvent.click(passed);
    expect(fixture.rpc).toHaveBeenCalledTimes(2);
    expect(fixture.haptic).toHaveBeenCalledExactlyOnceWith("date");

    expect(await screen.findByRole("button", { name: "Pick Third bin" })).toBeEnabled();
    expect(container.querySelector(".date-pair-entering")).toBeInTheDocument();
    expect(container.querySelector("[data-date-result]")).toBeNull();
    expect(container.querySelector(".date-winner-heart")).toBeNull();
    expect(container.querySelector(".date-saved-heart")).toHaveAttribute("aria-hidden", "true");
    expect(fixture.rpc).toHaveBeenCalledWith("ob_date_session", {
      p_token: "offer-1",
      p_pick: pick,
    });
    expect(fixture.rpc).toHaveBeenCalledTimes(2);
    expect(fixture.haptic).toHaveBeenCalledExactlyOnceWith("date");
  });

  it("allows the next confirmed choice without reusing the previous result", async () => {
    const next = {
      ...initial,
      used: 1,
      accepted: true,
      token: "offer-2",
      sides: [initial.sides[1], { id: "c", title: "Third bin", city: "Bath", country: "UK" }],
    };
    const last = {
      ...next,
      used: 2,
      token: "offer-3",
      sides: [initial.sides[0], next.sides[1]],
    };
    fixture.rpc
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce(next)
      .mockResolvedValueOnce(last);
    const { container } = mount(<SpeedDating />);
    fireEvent.click(await screen.findByRole("button", { name: "Pick First bin" }));
    fireEvent.click(await screen.findByRole("button", { name: "Pick Third bin" }));
    await waitFor(() =>
      expect(container.querySelector('[data-date-result="chosen"]')).toHaveTextContent("Third bin"),
    );
    await screen.findByRole("button", { name: "Pick First bin" });
    expect(container.querySelector("[data-date-result]")).toBeNull();
    expect(screen.getByText("18 left today")).toBeVisible();
    expect(fixture.rpc).toHaveBeenCalledWith("ob_date_session", {
      p_token: "offer-2",
      p_pick: "c",
    });
    expect(fixture.rpc).toHaveBeenCalledTimes(3);
    expect(fixture.haptic).toHaveBeenCalledTimes(2);
  });

  it("does not delay the next pairing when reduced motion is enabled", async () => {
    const original = window.matchMedia;
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      ...original(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    fixture.rpc.mockResolvedValueOnce(initial).mockResolvedValueOnce({
      ...initial,
      used: 1,
      accepted: true,
      token: "offer-2",
      sides: [initial.sides[1], { id: "c", title: "Third bin", city: "", country: "" }],
    });
    const { container } = mount(<SpeedDating />);
    fireEvent.click(await screen.findByRole("button", { name: "Pick Second bin" }));
    expect(await screen.findByRole("button", { name: "Pick Third bin" })).toBeEnabled();
    expect(container.querySelector("[data-date-result]")).toBeNull();
    expect(container.querySelector(".date-saved-heart")).toBeInTheDocument();
    expect(fixture.haptic).toHaveBeenCalledExactlyOnceWith("date");
  });

  it.each(["full", "empty"])(
    "celebrates the final saved date before showing the %s end state",
    async (state) => {
      fixture.rpc.mockResolvedValueOnce({ ...initial, used: 19 }).mockResolvedValueOnce({
        ...initial,
        accepted: true,
        used: 20,
        state,
        token: undefined,
        sides: [],
      });
      const { container } = mount(<SpeedDating />);
      fireEvent.click(await screen.findByRole("button", { name: "Pick Second bin" }));
      await waitFor(() =>
        expect(container.querySelector('[data-date-result="chosen"]')).toHaveTextContent(
          "Second bin",
        ),
      );
      expect(screen.getByText("0 left today")).toBeVisible();
      expect(screen.queryByRole("link", { name: "See the Speed Dating Binboard" })).toBeNull();
      await screen.findByRole("link", { name: "See the Speed Dating Binboard" });
      expect(screen.queryByRole("button", { name: /Pick/ })).toBeNull();
      expect(container.querySelector(".date-winner-heart")).toBeNull();
      expect(fixture.haptic).toHaveBeenCalledExactlyOnceWith("date");
    },
  );
  it("does not show a Love confirmation for an unaccepted or failed pick", async () => {
    fixture.rpc
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce({ ...initial, accepted: false, token: "offer-2" })
      .mockRejectedValueOnce(new Error("Network error"));
    const { container } = mount(<SpeedDating />);
    fireEvent.click(await screen.findByRole("button", { name: "Pick First bin" }));
    await screen.findByText("Your dates have changed. Here’s where you are now.");
    expect(container.querySelector(".liquid-heart")).toBeNull();
    expect(container.querySelector("[data-date-result]")).toBeNull();
    expect(container.querySelector(".date-pair-entering")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pick First bin" }));
    await screen.findByRole("alert");
    expect(container.querySelector(".liquid-heart")).toBeNull();
    expect(container.querySelector("[data-date-result]")).toBeNull();
    expect(container.querySelector(".date-saved-heart")).toBeNull();
    expect(container.querySelector("[data-vote-pending]")).toBeNull();
    expect(screen.queryByText("Saving your pick…")).toBeNull();
    expect(screen.getByRole("button", { name: "Pick First bin" })).toBeEnabled();
    expect(fixture.haptic).not.toHaveBeenCalled();
  });
  it.each(["empty", "full"])("stops offering votes on a %s session", async (state) => {
    fixture.rpc.mockResolvedValue({
      ...initial,
      state,
      used: state === "full" ? 20 : 3,
      sides: [],
    });
    mount(<SpeedDating />);
    await screen.findByRole("link", { name: "See the Speed Dating Binboard" });
    expect(screen.queryByRole("button", { name: /Pick/ })).toBeNull();
  });
  it("links an exhausted Discover feed to the remaining dates", async () => {
    fixture.rpc.mockResolvedValue({ ...initial, used: 7 });
    mount(<DateInvitation />);
    expect(await screen.findByRole("link", { name: "Meet your dates" })).toHaveAttribute(
      "href",
      "/speed-dating",
    );
    expect(screen.getByText("13 dates left today.")).toBeVisible();
  });
  it("removes the Discover invitation when all dates have been used", async () => {
    fixture.rpc.mockResolvedValue({ ...initial, used: 20, state: "full" });
    mount(<DateInvitation />);
    await waitFor(() => expect(fixture.rpc).toHaveBeenCalledOnce());
    expect(screen.queryByRole("link")).toBeNull();
  });
  it.each([
    ["guest", "Sign in / sign up"],
    ["unverified", "Verify my email"],
  ])("gates the %s voting flow", async (kind, label) => {
    fixture.user = kind === "guest" ? null : { id: "test-member", email_confirmed_at: null };
    mount(<SpeedDating />);
    expect(await screen.findByRole("link", { name: label })).toBeVisible();
    expect(fixture.rpc).not.toHaveBeenCalled();
  });
});
