import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { BinProfileLink } from "@/components/bin-profile-link";

afterEach(cleanup);

describe("bin profile links", () => {
  it("keeps the public href and records origin only in history, including Back and Forward", async () => {
    const previous = window.location.href;
    window.history.replaceState(null, "", "/binboard");
    try {
      const root = createRootRoute({ component: Outlet });
      const board = createRoute({
        getParentRoute: () => root,
        path: "/binboard",
        component: () => (
          <BinProfileLink to="/bin/$id" params={{ id: "bin-one" }} source="botw-current">
            Canal crush
          </BinProfileLink>
        ),
      });
      const bin = createRoute({
        getParentRoute: () => root,
        path: "/bin/$id",
        component: () => <h1>Bin details</h1>,
      });
      const router = createRouter({
        routeTree: root.addChildren([board, bin]),
        history: createMemoryHistory({ initialEntries: ["/binboard"] }),
      });
      await router.load();
      render(<RouterProvider router={router} />);
      const link = await screen.findByRole("link", { name: "Canal crush" });
      expect(link).toHaveAttribute("href", "/bin/bin-one");
      fireEvent.click(link);
      await screen.findByRole("heading", { name: "Bin details" });
      expect(router.state.location.state.onlybinsLinkedProfile).toEqual({
        binId: "bin-one",
        origin: "/binboard",
        source: "botw-current",
      });
      await act(async () => router.history.back());
      await screen.findByRole("link", { name: "Canal crush" });
      await act(async () => router.history.forward());
      await waitFor(() =>
        expect(router.state.location.state.onlybinsLinkedProfile?.binId).toBe("bin-one"),
      );
    } finally {
      window.history.replaceState(null, "", previous);
    }
  });
});
