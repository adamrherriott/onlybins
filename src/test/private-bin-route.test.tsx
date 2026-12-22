import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { Suspense, type ComponentType, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/bin.$id";

// Reproduce the first render after the public loader returned a private 404.
// Supabase permissions are checked separately against the isolated database.
const fixture = vi.hoisted(() => ({
  user: null as null | { id: string },
  ready: true,
  isAdmin: false,
  read: vi.fn(),
  sign: vi.fn(),
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => fixture }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({
    options,
    useParams: () => ({ id: "pending" }),
    useSearch: () => ({ moderation: "pending" }),
  }),
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
  useRouter: () => ({}),
  useRouterState: () => undefined,
  useNavigate: () => vi.fn(),
}));
vi.mock("@/lib/public-bin.functions", () => ({ getPublicBin: async () => null }));
vi.mock("@/lib/voting.functions", () => ({ submitVote: vi.fn() }));
vi.mock("@/lib/moderation-cleanup.functions", () => ({
  listPendingDeletions: async () => [],
  moderateSubmission: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: fixture.read }),
        in: async () => ({ data: [] }),
      }),
    }),
    storage: { from: () => ({ createSignedUrls: fixture.sign }) },
  },
}));
vi.mock("@/components/bin-profile-map", () => ({ default: () => null }));
vi.mock("@/components/bin-profile-scores", () => ({ BinProfileScores: () => null }));
vi.mock("@/components/battles", () => ({ BinHonours: () => null }));
vi.mock("@/components/bin-sharing", () => ({ BinSharing: () => <span>Share publicly</span> }));
vi.mock("@/components/account-agreement", () => ({ AccountAgreementGate: () => null }));
vi.mock("@/components/page-skeletons", () => ({ BinProfileSkeleton: () => <p>Restoring</p> }));
vi.mock("@/components/onlybins", () => ({
  StatusPill: () => null,
  ErrorState: () => <p>Read error</p>,
}));

const Detail = Route.options.component as ComponentType;
let client: QueryClient;
function profile() {
  return (
    <QueryClientProvider client={client}>
      <Suspense fallback={null}>
        <Detail />
      </Suspense>
    </QueryClientProvider>
  );
}
beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["public-bin", "pending"], null);
  fixture.ready = true;
  fixture.user = null;
  fixture.isAdmin = false;
  fixture.read.mockReset().mockResolvedValue({
    data: {
      id: "pending",
      owner_id: "owner",
      image_path: "private.webp",
      moderation_status: "pending",
      title: "Waiting for approval",
      city: "London",
      country: "UK",
      category: "recycling",
    },
  });
  fixture.sign.mockReset().mockResolvedValue({
    data: [{ path: "private.webp", signedUrl: "/private/authorised" }],
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});

describe("direct link to a pending bin", () => {
  it("never requests private data for guests", () => {
    render(profile());
    expect(screen.getByText("This bin has moved on.")).toBeVisible();
    expect(fixture.read).not.toHaveBeenCalled();
    expect(fixture.sign).not.toHaveBeenCalled();
  });

  it("waits for sign-in, then clears the owner's view on an account switch", async () => {
    fixture.ready = false;
    const view = render(profile());
    expect(screen.getByText("Restoring")).toBeVisible();
    fixture.ready = true;
    fixture.user = { id: "owner" };
    view.rerender(profile());
    expect(await screen.findByRole("img")).toHaveAttribute("src", "/private/authorised");
    expect(screen.queryByText("Share publicly")).toBeNull();
    expect(screen.queryByText("Approve")).toBeNull();
    fixture.user = { id: "other" };
    fixture.read.mockResolvedValue({ data: null });
    view.rerender(profile());
    expect(screen.queryByRole("img")).toBeNull();
    expect(await screen.findByText("This bin has moved on.")).toBeVisible();
    expect(fixture.sign).toHaveBeenCalledTimes(1);
  });

  it("shows moderation controls to the signed-in administrator only", async () => {
    fixture.user = { id: "admin" };
    fixture.isAdmin = true;
    render(profile());
    expect(await screen.findByRole("img")).toHaveAttribute("src", "/private/authorised");
    expect(screen.getByRole("region", { name: "Moderation decision" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Back to moderation/ })).toHaveAttribute(
      "href",
      "/moderation",
    );
    expect(screen.queryByText("Share publicly")).toBeNull();
  });
});
