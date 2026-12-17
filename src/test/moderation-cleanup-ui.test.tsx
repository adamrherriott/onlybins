import {
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
  act,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

const mock = vi.hoisted(() => ({
  action: vi.fn(),
  listJobs: vi.fn(),
  bins: vi.fn(),
  isAdmin: true,
}));
vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ invalidate: vi.fn() }),
  Link: ({ children }: { children: ReactNode }) => <a href="/bin/test">{children}</a>,
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ isAdmin: mock.isAdmin, ready: true }),
}));
vi.mock("@/lib/moderation-cleanup.functions", () => ({
  moderateSubmission: mock.action,
  listPendingDeletions: mock.listJobs,
}));
vi.mock("@/lib/bins-api", () => ({ listByStatus: mock.bins }));
vi.mock("@/components/onlybins", () => ({
  PageHeading: ({ title }: { title: string }) => <h1>{title}</h1>,
  Loading: () => <p>Loading</p>,
  ErrorState: ({ message }: { message: string }) => <p>{message}</p>,
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ order: async () => ({ data: [], error: null }) }),
      }),
    }),
  },
}));
import { AdminApprovals, type ApprovalStatus } from "@/components/admin-approvals";

function Moderation() {
  const [tab, setTab] = useState<ApprovalStatus>("pending");
  return <AdminApprovals tab={tab} setTab={setTab} />;
}
const binId = "00000000-0000-4000-8000-000000000001";
let client: QueryClient;
const bin = {
  id: binId,
  title: "Disposable test bin",
  city: "London",
  country: "UK",
  category: "recycling",
  username: "tester",
  moderation_status: "pending",
};
function open() {
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <Moderation />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mock.isAdmin = true;
  mock.bins.mockResolvedValue([bin]);
  mock.listJobs.mockResolvedValue([]);
  vi.spyOn(window, "confirm").mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  client?.clear();
  vi.restoreAllMocks();
});

describe("admin location controls", () => {
  it("shows a location action only for pending and approved uploads", async () => {
    mock.bins.mockResolvedValue(["pending", "approved", "hidden", "rejected"].map((status) => ({
      ...bin, title: status, id: status, moderation_status: status,
    })));
    open();
    await screen.findByRole("button", { name: "Edit location for pending" });
    expect(screen.getAllByRole("button", { name: /Edit location for/ })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Edit location for approved" })).toBeEnabled();
  });

  it("keeps location actions out of the non-admin view", () => {
    mock.isAdmin = false;
    open();
    expect(screen.queryByRole("button", { name: /Edit location/ })).toBeNull();
    expect(mock.bins).not.toHaveBeenCalled();
  });
});

describe("moderation deletion feedback", () => {
  it("unlocks retry after a stopped attempt expires even if its job data is unchanged", async () => {
    const now = Date.now();
    const jobs = [
      {
        bin_id: binId,
        action: "reject",
        requested_at: new Date(now).toISOString(),
        attempts: 1,
        last_failure: null,
        lease_until: new Date(now + 120000).toISOString(),
      },
    ];
    mock.listJobs.mockResolvedValue(jobs);
    open();
    fireEvent.click(screen.getByRole("button", { name: /Deletion pending/ }));
    const retry = await screen.findByRole("button", { name: "Retry deletion" });
    expect(retry).toBeDisabled();
    await act(async () => {
      client.setQueryData(["mod-deletions"], jobs, { updatedAt: now + 121000 });
    });
    await waitFor(() => expect(retry).toBeEnabled());
    expect(mock.action).not.toHaveBeenCalled();
  });
  it("shows a failed deletion as pending, then allows a confirmed successful retry", async () => {
    mock.action.mockImplementation(
      async ({ data }: { data: { action: string } }) => {
        if (data.action === "reject") {
          mock.listJobs.mockResolvedValue([
            {
              bin_id: binId,
              action: "reject",
              requested_at: "2026-11-24T09:00:00Z",
              attempts: 1,
              last_failure: "storage",
              lease_until: null,
            },
          ]);
          return { status: "pending", failure: "storage" };
        }
        mock.listJobs.mockResolvedValue([]);
        mock.bins.mockResolvedValue([]);
        return { status: "deleted" };
      },
    );
    open();
    const reject = await screen.findByRole("button", {
      name: "Hold to reject",
    });
    await waitFor(() => expect(reject).toBeEnabled());
    fireEvent.click(reject);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Deletion is not finished",
      ),
    );
    expect(screen.getByRole("status")).not.toHaveTextContent(
      "have been deleted",
    );
    fireEvent.click(screen.getByRole("button", { name: /Deletion pending/ }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Retry deletion" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "photo and upload record have been deleted",
      ),
    );
    expect(mock.action).toHaveBeenLastCalledWith({
      data: { binId, action: "retry" },
    });
  });
  it("does not request deletion when the moderator cancels confirmation", async () => {
    (window.confirm as Mock).mockReturnValue(false);
    open();
    const reject = await screen.findByRole("button", {
      name: "Hold to reject",
    });
    await waitFor(() => expect(reject).toBeEnabled());
    fireEvent.click(reject);
    expect(mock.action).not.toHaveBeenCalled();
  });
  it("does not fetch cleanup jobs for an ordinary member", () => {
    mock.isAdmin = false;
    open();
    expect(screen.getByText(/administrators only/)).toBeInTheDocument();
    expect(mock.listJobs).not.toHaveBeenCalled();
    expect(mock.bins).not.toHaveBeenCalled();
  });
});
