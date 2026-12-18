import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BinSharing } from "@/components/bin-sharing";
import { ConfirmationStatus } from "@/components/confirmation-feedback";

const bin = { id: "fixture", title: "Test bin" };
const generate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/bin-card", () => ({ generateBinCard: generate }));

const clipboard = vi.fn();
const share = vi.fn();

function setDeviceShare(value: typeof share | undefined) {
  Object.defineProperty(navigator, "share", { configurable: true, value });
}
function pulse() {
  return document.querySelector(".ob-confirmation-pulse");
}

beforeEach(() => {
  vi.clearAllMocks();
  clipboard.mockResolvedValue(undefined);
  share.mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: clipboard },
  });
  setDeviceShare(undefined);
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "clipboard");
  Reflect.deleteProperty(navigator, "share");
});

describe("confirmed action feedback", () => {
  it("keeps the status text accessible and the pulse decorative", () => {
    const { rerender } = render(<ConfirmationStatus message="Saving…" />);
    expect(screen.getByRole("status")).toHaveTextContent("Saving…");
    expect(pulse()).toBeNull();
    rerender(<ConfirmationStatus message="Profile saved." confirmed confirmationKey={1} />);
    const first = pulse();
    expect(first).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Profile saved.");
    rerender(<ConfirmationStatus message="Profile saved." confirmed confirmationKey={2} />);
    expect(pulse()).not.toBe(first);
    rerender(<ConfirmationStatus message="Could not save." />);
    expect(pulse()).toBeNull();
  });

  it("waits for clipboard confirmation and replays on repeated successful copies", async () => {
    let copied!: () => void;
    clipboard.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          copied = resolve;
        }),
    );
    render(<BinSharing bin={bin} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    expect(pulse()).toBeNull();
    await act(async () => copied());
    expect(screen.getByRole("status")).toHaveTextContent("Link copied");
    const first = pulse();
    expect(first).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await waitFor(() => {
      expect(pulse()).not.toBeNull();
      expect(pulse()).not.toBe(first);
    });
    expect(clipboard).toHaveBeenCalledWith("https://onlybins.app/bin/fixture");
  });

  it("never celebrates a failed copy", async () => {
    clipboard.mockRejectedValueOnce(new Error("Clipboard denied"));
    render(<BinSharing bin={bin} />);
    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
    await screen.findByText(/Couldn’t copy the link/);
    expect(pulse()).toBeNull();
  });

  it("confirms a share handoff, but not cancellation", async () => {
    setDeviceShare(share);
    render(<BinSharing bin={bin} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await screen.findByText(/Link handed off/);
    expect(pulse()).not.toBeNull();
    share.mockRejectedValueOnce(new DOMException("Cancelled", "AbortError"));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Share" })));
    expect(pulse()).toBeNull();
    expect(clipboard).not.toHaveBeenCalled();
  });

  it("confirms only the successful clipboard fallback when native sharing fails", async () => {
    setDeviceShare(share);
    share.mockRejectedValueOnce(new Error("Share failed"));
    render(<BinSharing bin={bin} />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await screen.findByText(/Link copied instead/);
    expect(pulse()).not.toBeNull();
    expect(clipboard).toHaveBeenCalledOnce();
  });
});
