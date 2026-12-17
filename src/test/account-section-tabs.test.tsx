import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  Outlet,
} from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AccountSectionTabs, type AccountSection } from "@/components/account-section-tabs";

const labels = [
  "Account details",
  "My Bins",
  "Loved Bins",
  "My Bin Type",
  "Bin Passport",
  "Notifications",
  "Achievements",
];
const values = ["", "bins", "loved", "bin-type", "passport", "communications", "achievements"];

async function mount(url = "/my-onlybins") {
  const rootRoute = createRootRoute({ component: Outlet });
  const accountRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/my-onlybins",
    validateSearch: (search: Record<string, unknown>): { section?: AccountSection } => ({
      ...(search["section"] ? { section: search["section"] as AccountSection } : {}),
    }),
    component: () => {
      const search = accountRoute.useSearch() as { section?: AccountSection };
      return <AccountSectionTabs section={search.section} />;
    },
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([accountRoute]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  for (const key of ["offsetLeft", "offsetTop", "offsetWidth", "offsetHeight"] as const) {
    vi.spyOn(HTMLElement.prototype, key, "get").mockImplementation(function (this: HTMLElement) {
      const i = labels.indexOf(this.textContent ?? "");
      if (i === -1) return 0;
      const row = i < 3 ? 0 : i < 5 ? 1 : 2;
      const col = row === 0 ? i : row === 1 ? i - 3 : i - 5;
      return {
        offsetLeft: 4 + col * (row === 0 ? 102 : 154),
        offsetTop: 4 + row * 60,
        offsetWidth: row === 0 ? 98 : 150,
        offsetHeight: 44,
      }[key];
    });
  }
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Connected Account navigation", () => {
  it("preserves all seven destinations and marks only the requested section current on a deep link", async () => {
    await mount("/my-onlybins?section=achievements");
    const nav = await screen.findByRole("navigation", { name: "My OnlyBins" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(labels);
    expect(links.map((l) => l.getAttribute("href"))).toEqual(
      values.map((v) => (v ? `/my-onlybins?section=${v}` : "/my-onlybins")),
    );
    expect(nav.querySelectorAll(".ob-account-strip[aria-hidden=true]")).toHaveLength(3);
    expect(nav.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
    expect(links[6]).toHaveAttribute("aria-current", "page");
    const indicator = nav.querySelector<HTMLElement>(".ob-tab-indicator");
    expect(indicator?.style.transform).toBe("translate3d(158px, 124px, 0)");
    expect(indicator?.style.width).toBe("150px");
  });

  it("moves the existing highlight between links, including browser Back and Account details", async () => {
    const router = await mount();
    const nav = await screen.findByRole("navigation", { name: "My OnlyBins" });
    const indicator = nav.querySelector<HTMLElement>(".ob-tab-indicator")!;
    expect(indicator.style.transform).toBe("translate3d(4px, 4px, 0)");
    const target = within(nav).getByRole("link", { name: "Notifications" });
    target.focus();
    fireEvent.click(target, { button: 0 });
    await waitFor(() => expect(target).toHaveAttribute("aria-current", "page"));
    expect(target).toHaveFocus();
    expect(nav.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
    expect(nav.querySelector(".ob-tab-indicator")).toBe(indicator);
    expect(indicator.style.transform).toBe("translate3d(4px, 124px, 0)");
    await act(async () => router.history.back());
    await waitFor(() =>
      expect(within(nav).getByRole("link", { name: "Account details" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
    expect(nav.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
    expect(indicator.style.transform).toBe("translate3d(4px, 4px, 0)");
  });
});
