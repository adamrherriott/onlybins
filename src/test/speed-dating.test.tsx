import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {children}
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  fixture.rpc.mockReset();
  fixture.haptic.mockReset();
  fixture.user = { id: "test-member", email_confirmed_at: "verified" };
});
afterEach(cleanup);
describe("Speed Dating", () => {
  it("opens the next date from the vote response and shows the new allowance", async () => {
    fixture.rpc.mockResolvedValueOnce(initial).mockResolvedValueOnce({
      ...initial,
      used: 1,
      accepted: true,
      token: "offer-2",
      sides: [initial.sides[1], { id: "c", title: "Third bin", city: "Bath", country: "UK" }],
    });
    const { container } = mount(<SpeedDating />);
    expect(container.querySelector(".liquid-heart")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Pick First bin" }));
    await screen.findByRole("button", { name: "Pick Third bin" });
    expect(screen.getByText("19 left today")).toBeVisible();
    expect(container.querySelector(".liquid-heart")).toHaveAttribute("aria-hidden", "true");
    expect(fixture.rpc).toHaveBeenCalledWith("ob_date_session", {
      p_token: "offer-1",
      p_pick: "a",
    });
    expect(fixture.rpc).toHaveBeenCalledTimes(2);
    expect(fixture.haptic).toHaveBeenCalledExactlyOnceWith("date");
  });
  it("does not show a Love confirmation for an unaccepted or failed pick", async () => {
    fixture.rpc
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce({ ...initial, accepted: false, token: "offer-2" })
      .mockRejectedValueOnce(new Error("Network error"));
    const { container } = mount(<SpeedDating />);
    fireEvent.click(await screen.findByRole("button", { name: "Pick First bin" }));
    await screen.findByText("Your dates have changed. Here’s where you are now.");
    expect(container.querySelector(".liquid-heart")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pick First bin" }));
    await screen.findByRole("alert");
    expect(container.querySelector(".liquid-heart")).toBeNull();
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
