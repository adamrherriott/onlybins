import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: null, ready: true, profile: null, isAdmin: false }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    activeOptions: _activeOptions,
    activeProps: _activeProps,
    ...props
  }: {
    to: string;
    children: ReactNode;
    activeOptions?: unknown;
    activeProps?: unknown;
  }) => (
    <a href={to} {...props} onClick={(event) => event.preventDefault()}>
      {children}
    </a>
  ),
  useRouter: () => ({ routesById: {} }),
  useRouterState: () => "legal-menu-entry",
  useLocation: ({ select }: { select: (location: { pathname: string }) => string }) =>
    select({ pathname: "/auth" }),
}));
import { AppShell } from "@/components/onlybins";
afterEach(cleanup);
describe("public legal menu", () => {
  it("provides public policies, email and social links in the signed-out menu", () => {
    render(
      <AppShell>
        <p>Page content</p>
      </AppShell>,
    );
    const summary = screen.getByLabelText("Information and policies");
    const details = summary.closest("details");
    expect(details).not.toHaveAttribute("open");
    fireEvent.click(summary);
    expect(details).toHaveAttribute("open");
    const nav = within(screen.getByRole("navigation", { name: "Public information" }));
    expect(nav.getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
    expect(nav.getByRole("link", { name: "Privacy Notice" })).toHaveAttribute("href", "/privacy");
    expect(nav.getByRole("link", { name: "Support" })).toHaveAttribute(
      "href",
      "mailto:support@onlybins.app",
    );
    expect(nav.getByRole("link", { name: "Say hello" })).toHaveAttribute(
      "href",
      "mailto:hello@onlybins.app",
    );
    const linkedin = nav.getByRole("link", { name: "LinkedIn" });
    expect(linkedin).toHaveAttribute("href", "https://www.linkedin.com/company/onlybins/");
    expect(linkedin).toHaveAttribute("target", "_blank");
    expect(linkedin).toHaveAttribute("rel", "noopener noreferrer");
    const instagram = nav.getByRole("link", { name: "Instagram" });
    expect(instagram).toHaveAttribute("href", "https://www.instagram.com/onlybins.app");
    expect(instagram).toHaveAttribute("target", "_blank");
    expect(instagram).toHaveAttribute("rel", "noopener noreferrer");
    const footer = within(screen.getByRole("navigation", { name: "Site information" }));
    for (const name of ["Support", "Say hello", "LinkedIn", "Instagram"]) {
      expect(footer.getByRole("link", { name })).toHaveAttribute(
        "href",
        nav.getByRole("link", { name }).getAttribute("href"),
      );
    }
    fireEvent.click(nav.getByRole("link", { name: "Terms of Use" }));
    expect(details).not.toHaveAttribute("open");
  });
});

describe("compact navigation", () => {
  it("lets keyboard users skip directly to main content", () => {
    render(
      <AppShell>
        <p>Page content</p>
      </AppShell>,
    );
    const link = screen.getByRole("link", { name: "Skip to main content" });
    expect(link).toHaveAttribute("href", "#main-content");
    fireEvent.click(link);
    expect(screen.getByRole("main")).toHaveFocus();
  });
  it("keeps the seven routes in order with full accessible names", () => {
    render(
      <AppShell>
        <p>Page content</p>
      </AppShell>,
    );
    const nav = within(screen.getByRole("navigation", { name: "Mobile navigation" }));
    const links = nav.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/",
      "/map",
      "/speed-dating",
      "/upload",
      "/binboard",
      "/binfluencers",
      "/my-onlybins",
    ]);
    const binfluencers = nav.getByRole("link", { name: "Binfluencers" });
    expect(binfluencers).toHaveTextContent("Binfluencers");
    expect(binfluencers.querySelector("wbr")).toBeInTheDocument();
    expect(nav.getByRole("link", { name: "My OnlyBins" })).toHaveTextContent("Account");
  });
});
