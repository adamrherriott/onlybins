import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Navigation } from "@/components/onlybins";

vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ isAdmin: true }) }));
vi.mock("@/components/easter-eggs", () => ({
  SeasonalSurprise: () => null,
  SecretTap: () => null,
}));
afterEach(cleanup);

describe("main navigation", () => {
  it("marks exactly one section current across queries and back navigation", async () => {
    const root = createRootRoute({
      component: () => (
        <>
          <Navigation />
          <Navigation mobile />
          <Outlet />
        </>
      ),
    });
    const paths = [
      "/",
      "/map",
      "/speed-dating",
      "/upload",
      "/binboard",
      "/binfluencers",
      "/my-onlybins",
      "/admin",
      "/bin/$id",
    ];
    const router = createRouter({
      routeTree: root.addChildren(
        paths.map((path) =>
          createRoute({
            path,
            getParentRoute: () => root,
            component: () => null,
            validateSearch: (s: Record<string, unknown>) => s,
          }),
        ),
      ),
      history: createMemoryHistory({ initialEntries: ["/binboard?board=dating"] }),
    });
    await router.load();
    render(<RouterProvider router={router} />);
    const desktop = await screen.findByRole("navigation", { name: "Main navigation" });
    const mobile = screen.getByRole("navigation", { name: "Mobile navigation" });
    expect(desktop.querySelectorAll("[aria-current=page]")).toHaveLength(1);
    expect(mobile.querySelectorAll("[aria-current=page]")).toHaveLength(1);
    expect(within(desktop).getByRole("link", { name: "The Binboard" })).toHaveClass("active");
    expect(within(mobile).getByRole("link", { name: "The Binboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    fireEvent.click(within(mobile).getByRole("link", { name: "Map" }));
    await waitFor(() =>
      expect(within(desktop).getByRole("link", { name: "Map" })).toHaveClass("active"),
    );
    await act(async () => router.history.back());
    await waitFor(() =>
      expect(within(mobile).getByRole("link", { name: "The Binboard" })).toHaveClass("active"),
    );
    await act(async () => router.navigate({ to: "/bin/$id", params: { id: "test" } }));
    expect(desktop.querySelectorAll("[aria-current=page]")).toHaveLength(0);
    expect(mobile.querySelectorAll("[aria-current=page]")).toHaveLength(0);
  });
});
