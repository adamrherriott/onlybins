import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  user: { id: "member-1" } as { id: string } | null,
  read: vi.fn(),
  accept: vi.fn(),
  signOut: vi.fn(),
  release: {
    status: "published",
    id: "release-1",
    termsVersion: "1.2",
    privacyVersion: "1.4",
    termsSha256: "a".repeat(64),
    privacySha256: "b".repeat(64),
  },
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: m.user, ready: true, signOut: m.signOut }),
}));
vi.mock("@/lib/legal-release", () => ({ legalRelease: m.release }));
vi.mock("@/lib/account-legal", () => ({
  readOwnAgreement: m.read,
  acceptCurrentAgreement: m.accept,
  hasCurrentAgreement: (v: unknown) =>
    (v as { accepted?: boolean } | null)?.accepted === true,
}));
import { AccountAgreementGate } from "@/components/account-agreement";
function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      {children}
    </QueryClientProvider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  m.user = { id: "member-1" };
  m.release.status = "published";
  m.read.mockResolvedValue({ accepted: false });
  m.accept.mockResolvedValue({ accepted: true });
});
afterEach(cleanup);
describe("member agreement panel", () => {
  it("shows public content without querying acceptance for signed-out visitors", () => {
    m.user = null;
    render(
      <AccountAgreementGate>
        <p>Public content</p>
      </AccountAgreementGate>,
      { wrapper },
    );
    expect(screen.getByText("Public content")).toBeInTheDocument();
    expect(m.read).not.toHaveBeenCalled();
  });
  it("starts unticked, explains social features and provides policy/support access", async () => {
    render(
      <AccountAgreementGate>
        <p>Voting controls</p>
      </AccountAgreementGate>,
      { wrapper },
    );
    await screen.findByRole("heading", {
      name: "Before your next upload or vote",
    });
    expect(screen.queryByText("Voting controls")).not.toBeInTheDocument();
    for (const checkbox of screen.getAllByRole("checkbox"))
      expect(checkbox).not.toBeChecked();
    expect(
      screen.getByRole("button", { name: "Agree and continue" }),
    ).toBeDisabled();
    expect(
      screen.getByText(
        /Calendars, merchandise and paid ads need separate permission/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Read the Terms/ }),
    ).toHaveAttribute("href", "/terms");
    expect(
      screen.getByRole("link", { name: /Privacy Notice/ }),
    ).toHaveAttribute("href", "/privacy");
  });
  it("unlocks interactive content only after the server confirms acceptance", async () => {
    m.accept.mockImplementation(async () => {
      m.read.mockResolvedValue({ accepted: true });
      return { accepted: true };
    });
    render(
      <AccountAgreementGate>
        <p>Voting controls</p>
      </AccountAgreementGate>,
      { wrapper },
    );
    await screen.findByRole("heading", {
      name: "Before your next upload or vote",
    });
    for (const checkbox of screen.getAllByRole("checkbox"))
      fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Agree and continue" }));
    await screen.findByText("Voting controls");
    expect(m.accept).toHaveBeenCalledWith({ terms: true, adult: true });
  });
  it("retains the panel and reports failure if recording fails", async () => {
    m.accept.mockRejectedValue(new Error("offline"));
    render(
      <AccountAgreementGate>
        <p>Voting controls</p>
      </AccountAgreementGate>,
      { wrapper },
    );
    await screen.findByRole("heading", {
      name: "Before your next upload or vote",
    });
    for (const checkbox of screen.getAllByRole("checkbox"))
      fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Agree and continue" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not recorded");
    expect(screen.queryByText("Voting controls")).not.toBeInTheDocument();
  });
  it("keeps account content readable when requested and allows sign-out", async () => {
    render(
      <AccountAgreementGate allowRead>
        <p>Account details and deletion request</p>
      </AccountAgreementGate>,
      { wrapper },
    );
    expect(
      screen.getByText("Account details and deletion request"),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
    expect(m.signOut).toHaveBeenCalledOnce();
  });
  it("blocks agreement-dependent actions on a status error", async () => {
    m.read.mockRejectedValue(new Error("offline"));
    render(
      <AccountAgreementGate>
        <p>Voting controls</p>
      </AccountAgreementGate>,
      { wrapper },
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not check",
    );
    expect(screen.queryByText("Voting controls")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  });
  it("resets both declarations if another user signs in", async () => {
    const view = render(
      <AccountAgreementGate>
        <p>Voting controls</p>
      </AccountAgreementGate>,
      { wrapper },
    );
    await screen.findByRole("heading", {
      name: "Before your next upload or vote",
    });
    for (const checkbox of screen.getAllByRole("checkbox"))
      fireEvent.click(checkbox);
    m.user = { id: "member-2" };
    view.rerender(
      <AccountAgreementGate>
        <p>Voting controls</p>
      </AccountAgreementGate>,
    );
    await waitFor(() => {
      for (const checkbox of screen.getAllByRole("checkbox"))
        expect(checkbox).not.toBeChecked();
    });
  });
});
