import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ list: vi.fn(), remove: vi.fn(), invalidate: vi.fn() }));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "owner" }, profile: null }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/lib/bins-api", () => ({ listOwn: mocks.list }));
vi.mock("@/lib/bin-media.functions", () => ({ deleteOwnBin: mocks.remove }));
vi.mock("@/components/account-agreement", () => ({
  AccountAgreementGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/account-section-tabs", () => ({ AccountSectionTabs: () => null }));
vi.mock("@/components/achievements", () => ({ BadgeCollection: () => null }));
vi.mock("@/components/love-book", () => ({ LoveBook: () => null }));
vi.mock("@/components/my-bin-type", () => ({ MyBinType: () => null }));
vi.mock("@/components/bin-passport", () => ({ BinPassport: () => null }));
vi.mock("@/components/communication-preferences", () => ({ CommunicationPreferences: () => null }));
vi.mock("@/components/haptic-preferences", () => ({ HapticPreferences: () => null }));
vi.mock("@/components/onlybins", () => ({
  PageHeading: () => null,
  ErrorState: ({ message }: { message: string }) => <p>{message}</p>,
  Loading: () => <p>Loading</p>,
  StatusPill: () => null,
}));
vi.mock("@/components/bin-profile-link", () => ({
  BinProfileLink: ({ children, params }: { children: ReactNode; params: { id: string } }) => (
    <a href={"/bin/" + params.id}>{children}</a>
  ),
}));
vi.mock("@/lib/map-places", () => ({ locateBins: async () => ({ places: [] }) }));
vi.mock("@/lib/bin-location.functions", () => ({ updateBinLocation: vi.fn() }));
vi.mock("@/lib/avatar-media.functions", () => ({ changeAvatar: vi.fn() }));
import {
  createRootRoute,
  createRoute,
  createRouter,
  createMemoryHistory,
  RouterProvider,
  Outlet,
} from "@tanstack/react-router";
import { Route } from "@/routes/_authenticated/my-onlybins";
const Mine = Route.options.component as ComponentType;
const first = {
  id: "one",
  title: "First bin",
  owner_id: "owner",
  moderation_status: "pending",
  city: "London",
  country: "UK",
  category: "recycling",
};
const second = { ...first, id: "two", title: "Second bin" };
let resolveDelete: (result: boolean) => void;
let rejectDelete: (error: Error) => void;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(Route, "useSearch").mockReturnValue({ section: "bins" });
  mocks.list.mockResolvedValue([first, second]);
  mocks.remove.mockImplementation(
    () =>
      new Promise<boolean>((resolve, reject) => {
        resolveDelete = resolve;
        rejectDelete = reject;
      }),
  );
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function open(bins = [first, second]) {
  mocks.list.mockResolvedValue(bins);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const root = createRootRoute({ component: Outlet });
  const route = createRoute({
    getParentRoute: () => root,
    path: "/my-onlybins",
    component: () => <Mine />,
  });
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/my-onlybins"] }),
  });
  await router.load();
  vi.spyOn(router, "invalidate").mockImplementation(async () => {
    mocks.invalidate();
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  const trigger = await screen.findByRole("button", { name: "Delete First bin" });
  trigger.focus();
  fireEvent.click(trigger);
  return { client, trigger };
}

async function confirmDeletion() {
  const hold = screen.getByRole("button", { name: "Hold to delete bin" });
  hold.focus();
  fireEvent.click(hold, { detail: 0 });
  await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith({ data: "one" }));
}

it("returns focus on cancellation without deleting", async () => {
  await open();
  const cancel = screen.getByRole("button", { name: "Cancel" });
  expect(cancel).toHaveFocus();
  fireEvent.click(cancel);
  expect(screen.getByRole("button", { name: "Delete First bin" })).toHaveFocus();
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("keeps pending and failed deletions visible", async () => {
  await open();
  await confirmDeletion();
  expect(screen.getByRole("link", { name: "First bin" })).toBeInTheDocument();
  await act(async () => rejectDelete(new Error("Deletion failed")));
  expect(await screen.findByText("Deletion failed")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "First bin" })).toBeInTheDocument();
  expect(mocks.invalidate).not.toHaveBeenCalled();
});

it("removes only a confirmed row, revalidates and focuses the surviving neighbour", async () => {
  await open();
  await confirmDeletion();
  mocks.list.mockResolvedValue([second]);
  await act(async () => resolveDelete(true));
  await waitFor(() => expect(screen.queryByRole("link", { name: "First bin" })).toBeNull());
  expect(screen.getByRole("link", { name: "Second bin" })).toHaveFocus();
  expect(screen.getByText("Bin deleted.")).toBeInTheDocument();
  expect(mocks.invalidate).toHaveBeenCalledTimes(1);
});

it("handles final-bin deletion with the existing photo-cleanup warning", async () => {
  await open([first]);
  await confirmDeletion();
  mocks.list.mockResolvedValue([]);
  await act(async () => resolveDelete(false));
  expect(
    await screen.findByText("Bin deleted. The photo could not be removed from storage."),
  ).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "My Bins" })).toHaveFocus();
  expect(screen.getByRole("link", { name: "Upload your first bin" })).toBeInTheDocument();
});
