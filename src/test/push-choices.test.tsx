import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PushChoices } from "@/components/push-choices";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/engagement", () => ({ engagementRpc: rpc }));

function renderChoices(enableDevice: () => Promise<void>) {
  let settings = { categories: ["badges"], frequency: "weekly", zone: "Europe/London" };
  rpc.mockImplementation(
    async (
      name: string,
      payload?: { p_categories: string[]; p_frequency: string; p_zone: string },
    ) => {
      if (name === "ob_save_preferences" && payload) {
        settings = {
          categories: payload.p_categories,
          frequency: payload.p_frequency,
          zone: payload.p_zone,
        };
        return null;
      }
      return {
        options: [
          { key: "battles", label: "Battles", description: "New matches." },
          { key: "badges", label: "Badges", description: "New badges." },
        ],
        settings,
      };
    },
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
    const battles = await screen.findByRole("switch", { name: /Battles/ });
    expect(battles).not.toBeChecked();
    fireEvent.click(
      screen.getByRole("button", { name: "Enable this device and accept all 2 alert types" }),
    );
    await waitFor(() => expect(battles).toBeChecked());
    const status = await screen.findByText(
      "Your alert choices are saved for all your connected devices.",
    );
    await waitFor(() => expect(status.querySelector(".ob-confirmation-pulse")).toBeInTheDocument());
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
    const battles = screen.getByRole("switch", { name: /Battles/ });
    fireEvent.click(battles);
    expect(battles).toBeChecked();
    expect(rpc.mock.calls.every(([name]) => name === "ob_preferences")).toBe(true);
    fireEvent.click(categories);
    fireEvent.click(screen.getByText("Digests & quiet hours"));
    fireEvent.change(screen.getByLabelText("Summary frequency"), { target: { value: "daily" } });
    const quiet = screen.getByRole("switch", { name: /Quiet hours/ });
    expect(quiet).not.toBeChecked();
    fireEvent.click(quiet);
    expect(quiet).toBeChecked();
    expect(screen.getByLabelText("From")).toHaveValue("22:00");
    expect(screen.getByLabelText("Until")).toHaveValue("08:00");
    fireEvent.click(screen.getByRole("button", { name: "Save my choices" }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith(
        "ob_save_preferences",
        expect.objectContaining({
          p_action: "custom",
          p_frequency: "daily",
          p_start: "22:00",
          p_end: "08:00",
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
    expect(document.querySelector(".ob-confirmation-pulse")).toBeNull();
    expect(screen.getByRole("switch", { name: /Battles/ })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: /Badges/ })).toBeChecked();
    expect(rpc.mock.calls.every(([name]) => name === "ob_preferences")).toBe(true);
  });
});
