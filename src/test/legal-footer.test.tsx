import { cleanup, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: null, ready: true, profile: null, isAdmin: false }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useLocation: ({ select }: { select: (location: { pathname: string }) => string }) =>
    select({ pathname: "/auth" }),
}));
import { AppShell } from "@/components/onlybins";
afterEach(cleanup);
describe("public legal menu", () => {
  it("provides public terms, privacy, support and contact links in the signed-out menu", () => {
    render(
      <AppShell>
        <p>Page content</p>
      </AppShell>,
    );
    const nav = within(screen.getByRole("navigation", { name: "Public information" }));
    expect(nav.getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
    expect(nav.getByRole("link", { name: "Privacy Notice" })).toHaveAttribute("href", "/privacy");
    expect(nav.getByRole("link", { name: "Support" })).toHaveAttribute(
      "href",
      "mailto:support@onlybins.app",
    );
    expect(nav.getByRole("link", { name: "Contact" })).toHaveAttribute(
      "href",
      "mailto:hello@onlybins.app",
    );
  });
});
