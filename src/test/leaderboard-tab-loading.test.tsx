import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Route as BinboardRoute } from "@/routes/binboard";
import { Route as BinfluencersRoute } from "@/routes/binfluencers";

const fixture = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  loaded: undefined as unknown,
  bins: vi.fn(),
  people: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({
    options,
    useSearch: () => fixture.search,
    useLoaderData: () => fixture.loaded,
    useNavigate: () => vi.fn(),
  }),
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useRouter: () => ({}),
}));
vi.mock("@/lib/binboard.functions", () => ({ getBinboard: fixture.bins }));
vi.mock("@/lib/binfluencers.functions", () => ({ getBinfluencers: fixture.people }));
vi.mock("@/components/onlybins", () => ({
  PageHeading: ({ title }: { title: string }) => <h1>{title}</h1>,
  ErrorState: ({ message }: { message: string }) => <p role="alert">{message}</p>,
}));
vi.mock("@/components/profile-avatar", () => ({ ProfileAvatar: () => null }));
vi.mock("@/components/date-board", () => ({ DateBoard: () => null }));
vi.mock("@/components/botw-board", () => ({ BotwCurrent: () => null, BotwHistory: () => null }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Leaderboard loading during tab changes", () => {
  it("renders the server's initial public Binfluencer scores immediately, but not for another filter", async () => {
    const row = {
      username: "first",
      rank: 1,
      binCount: 20,
      loveCount: 8,
      passCount: 1,
      votedLoveCount: 5,
      votedPassCount: 2,
      dateCount: 1,
      score: 38,
    };
    fixture.search = { period: "weekly", sort: "lover" };
    fixture.loaded = { period: "weekly", sort: "lover", people: [row], updatedAt: Date.now() };
    let resolve!: (rows: unknown[]) => void;
    fixture.people.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const Component = BinfluencersRoute.options.component!;
    const view = () => (
      <QueryClientProvider client={client}>
        <Component />
      </QueryClientProvider>
    );
    const { rerender } = render(view());
    expect(screen.getByText("@first")).toBeInTheDocument();
    expect(fixture.people).not.toHaveBeenCalled();
    const controls = screen.getByRole("group", { name: "Rank Binfluencers by" });
    fixture.search = { period: "weekly", sort: "bins" };
    rerender(view());
    expect(screen.getByRole("status")).toHaveTextContent("Finding the Binfluencers");
    expect(screen.queryByText("@first")).toBeNull();
    expect(screen.getByRole("group", { name: "Rank Binfluencers by" })).toBe(controls);
    expect(screen.getByRole("button", { name: "Most bins" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await waitFor(() =>
      expect(fixture.people).toHaveBeenCalledWith({ data: { period: "weekly", sort: "bins" } }),
    );
    await act(async () => resolve([{ ...row, username: "second" }]));
    expect(await screen.findByText("@second")).toBeInTheDocument();
  });

  it("seeds the first Discover leaderboard and replaces only its results when changing period", async () => {
    const bin = {
      id: "bin1",
      title: "First bin",
      rank: 1,
      city: "London",
      country: "UK",
      imageUrl: null,
      loveCount: 7,
    };
    fixture.search = { board: "discover", period: "weekly" };
    fixture.loaded = { period: "weekly", bins: [bin], updatedAt: Date.now() };
    let resolve!: (rows: unknown[]) => void;
    fixture.bins.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const Component = BinboardRoute.options.component!;
    const view = () => (
      <QueryClientProvider client={client}>
        <Component />
      </QueryClientProvider>
    );
    const { rerender } = render(view());
    expect(screen.getByRole("heading", { name: "First bin" })).toBeInTheDocument();
    expect(fixture.bins).not.toHaveBeenCalled();
    const tabs = screen.getByRole("group", { name: "Leaderboard period" });
    fixture.search = { board: "discover", period: "monthly" };
    rerender(view());
    expect(screen.getByRole("status")).toHaveTextContent("Finding the most-loved bins");
    expect(screen.queryByRole("heading", { name: "First bin" })).toBeNull();
    expect(screen.getByRole("group", { name: "Leaderboard period" })).toBe(tabs);
    await waitFor(() => expect(fixture.bins).toHaveBeenCalledWith({ data: { period: "monthly" } }));
    await act(async () => resolve([{ ...bin, title: "Second bin" }]));
    expect(await screen.findByRole("heading", { name: "Second bin" })).toBeInTheDocument();
  });
});
