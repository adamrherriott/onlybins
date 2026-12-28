import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { EngagementAdmin } from "@/components/engagement-admin";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/engagement", () => ({ engagementRpc: rpc }));
vi.mock("@/components/battles", () => ({ BattleArchive: () => null }));
vi.mock("@/components/date-admin", () => ({ DateAdmin: () => null }));
vi.mock("@/components/notification-preview", () => ({ NotificationPreview: () => null }));
vi.mock("@/components/achievements", () => ({ BadgeIcon: () => null }));
vi.mock("recharts", () => ({
  ResponsiveContainer: () => null,
  LineChart: () => null,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  Tooltip: () => null,
  Legend: () => null,
  ReferenceLine: () => null,
}));

afterEach(() => {
  cleanup();
  rpc.mockReset();
});

it("uses switches for admin settings and preserves the existing control RPC parameters", async () => {
  const data = {
    series: [],
    cohorts: [],
    battles: [],
    catalogue: [{ slug: "first", title: "First bin", description: "Upload a bin", enabled: true }],
    settings: { transport: true, digest_hour: 10, closing_hours: 2 },
    categories: [{ key: "badges", label: "Badge alerts", enabled: false }],
    awards: [],
    deliveries: [],
    visits: 0,
    subscriptions: 0,
    subscribers: 0,
    performance: { accepted: 0, attempted: 0 },
    opens: { opened: 0, sent: 0 },
    withdrawals: 0,
    ever_opted: 0,
    started: "2026-12-01",
  };
  let finish: () => void = () => {};
  rpc.mockImplementation(async (name, args) => {
    if (name === "ob_engagement_dashboard") return data;
    if (args.p_action === "badge")
      data.catalogue = data.catalogue.map((badge) => ({ ...badge, enabled: args.p_enabled }));
    if (args.p_action === "category")
      data.categories = data.categories.map((category) => ({
        ...category,
        enabled: args.p_enabled,
      }));
    await new Promise<void>((resolve) => {
      finish = resolve;
    });
    return null;
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EngagementAdmin />
    </QueryClientProvider>,
  );
  const badge = await screen.findByRole("switch", { name: "Enable First bin" });
  const category = screen.getByRole("switch", { name: "Badge alerts" });
  expect(badge).toBeChecked();
  expect(category).not.toBeChecked();
  fireEvent.click(badge);
  await waitFor(() => expect(category).toBeDisabled());
  expect(rpc).toHaveBeenCalledWith("ob_engagement_control", {
    p_action: "badge",
    p_key: "first",
    p_enabled: false,
  });
  finish();
  await waitFor(() => expect(category).toBeEnabled());
  fireEvent.click(category);
  await waitFor(() => expect(badge).toBeDisabled());
  expect(rpc).toHaveBeenCalledWith("ob_engagement_control", {
    p_action: "category",
    p_key: "badges",
    p_enabled: true,
  });
  finish();
  await waitFor(() => expect(category).toBeChecked());
});
