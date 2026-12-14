import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PushChoices } from "@/components/push-choices";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/engagement", () => ({ engagementRpc: rpc }));

function renderChoices(enableDevice: () => Promise<void>) {
  rpc.mockImplementation(async (name: string) =>
    name === "ob_preferences"
      ? {
          options: [
            { key: "battles", label: "Battles", description: "New matches." },
            { key: "badges", label: "Badges", description: "New badges." },
          ],
          settings: { categories: ["badges"], frequency: "weekly", zone: "Europe/London" },
        }
      : null,
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PushChoices userId="fixture" enableDevice={enableDevice} deviceBusy={false} />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  rpc.mockReset();
});
describe("combined push consent", () => {
  it("saves all displayed categories after an explicit choice and successful connection", async () => {
    const connect = vi.fn().mockResolvedValue(undefined);
    renderChoices(connect);
    fireEvent.click(await screen.findByText("Alert types"));
    const battles = await screen.findByRole("checkbox", { name: /Battles/ });
    expect(battles).not.toBeChecked();
    fireEvent.click(
      screen.getByRole("button", { name: "Enable this device and accept all 2 alert types" }),
    );
    await waitFor(() => expect(battles).toBeChecked());
    expect(connect).toHaveBeenCalledOnce();
    expect(rpc).toHaveBeenCalledWith(
      "ob_save_preferences",
      expect.objectContaining({
        p_action: "all",
        p_wording: "phase1-push-v2",
        p_categories: ["battles", "badges"],
      }),
    );
  });
  it("keeps custom edits when sections close and saves frequency with the selected alerts", async () => {
    const connect = vi.fn();
    renderChoices(connect);
    const categories = await screen.findByText("Alert types");
    expect(categories.closest("details")).not.toHaveAttribute("open");
    fireEvent.click(categories);
    fireEvent.click(screen.getByRole("checkbox", { name: /Battles/ }));
    fireEvent.click(categories);
    fireEvent.click(screen.getByText("Digests & quiet hours"));
    fireEvent.change(screen.getByLabelText("Summary frequency"), { target: { value: "daily" } });
    fireEvent.click(screen.getByRole("button", { name: "Save my choices" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith(
        "ob_save_preferences",
        expect.objectContaining({
          p_action: "custom",
          p_frequency: "daily",
          p_categories: ["badges", "battles"],
        }),
      ),
    );
    expect(connect).not.toHaveBeenCalled();
  });
  it("keeps existing categories when the browser refuses the connection", async () => {
    renderChoices(vi.fn().mockRejectedValue(new Error("Permission denied")));
    fireEvent.click(await screen.findByText("Alert types"));
    fireEvent.click(await screen.findByRole("button", { name: /Enable this device/ }));
    await screen.findByText("Permission denied");
    expect(screen.getByRole("checkbox", { name: /Battles/ })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Badges/ })).toBeChecked();
    expect(rpc.mock.calls.every(([name]) => name === "ob_preferences")).toBe(true);
  });
});
