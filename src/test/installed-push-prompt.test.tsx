import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstalledPushPrompt } from "@/components/communication-preferences";

const mocks = vi.hoisted(() => ({
  subscribe: vi.fn(),
  insert: vi.fn(),
  getSubscription: vi.fn(),
  register: vi.fn(),
}));

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: { id: "member-id" }, ready: true }),
}));
vi.mock("@tanstack/react-router", () => ({ useLocation: () => "/my-onlybins" }));
vi.mock("@/lib/push.functions", () => ({ getPushPublicKey: async () => "test-key" }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: mocks.insert }) },
}));

function renderPrompt(installed = true) {
  vi.spyOn(window, "matchMedia").mockReturnValue({
    matches: installed,
  } as MediaQueryList);
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <InstalledPushPrompt />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
  vi.stubGlobal("Notification", { permission: "default" });
  vi.stubGlobal("PushManager", class {});
  const active = {
    pushManager: { subscribe: mocks.subscribe, getSubscription: mocks.getSubscription },
  };
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      register: mocks.register,
      getRegistration: async () => undefined,
      ready: Promise.resolve(active),
    },
  });
  mocks.getSubscription.mockResolvedValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("installed app notification prompt", () => {
  it("never asks for native permission in a browser tab", () => {
    renderPrompt(false);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.register).not.toHaveBeenCalled();
    expect(mocks.subscribe).not.toHaveBeenCalled();
  });

  it("only saves a device subscription after the user presses enable and the browser grants it", async () => {
    mocks.subscribe.mockResolvedValue({
      endpoint: "https://push.example/device",
      toJSON: () => ({ keys: { p256dh: "test-public", auth: "test-auth" } }),
    });
    mocks.insert.mockResolvedValue({ error: null });

    renderPrompt();
    const enable = await screen.findByRole("button", { name: "Enable notifications" });
    expect(mocks.subscribe).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    fireEvent.click(enable);

    await waitFor(() =>
      expect(mocks.insert).toHaveBeenCalledWith({
        user_id: "member-id",
        endpoint: "https://push.example/device",
        p256dh: "test-public",
        auth: "test-auth",
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("leaves push off after Not now and does not prompt again on that installation", async () => {
    const first = renderPrompt();
    fireEvent.click(await screen.findByRole("button", { name: "Not now" }));
    first.unmount();
    renderPrompt();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.subscribe).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
});
