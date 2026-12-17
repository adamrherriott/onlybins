import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  prepare: vi.fn(),
  upload: vi.fn(),
  haptic: vi.fn(),
}));
vi.mock("@/hooks/use-auth", () => ({ useAuth: () => ({ user: { id: "test-user" } }) }));
vi.mock("@/components/account-agreement", () => ({
  AccountAgreementGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/onlybins", () => ({
  PageHeading: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/components/bin-photo-crop", () => ({ BinPhotoCrop: () => null }));
vi.mock("@/lib/map-pins", () => ({ precisePinsEnabled: false }));
vi.mock("@/lib/photo-location", () => ({ suggestLocation: async () => null }));
vi.mock("@/lib/media", () => ({ reencodeImage: mocks.prepare }));
vi.mock("@/lib/bin-media.functions", () => ({ uploadBin: mocks.upload }));
vi.mock("@/lib/haptics", () => ({ triggerHaptic: mocks.haptic }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  Link: ({ children }: { children: ReactNode }) => <a href="/my-onlybins">{children}</a>,
}));

import { Route } from "@/routes/_authenticated/upload";
const Upload = Route.options.component as ComponentType;

let finishPrepare: (value: Blob) => void;
let compress: () => void;
let finishUpload: (result: { saved: boolean }) => void;
let rejectUpload: (error: Error) => void;
const photo = new Blob(["prepared"], { type: "image/webp" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "URL",
    Object.assign(URL, {
      createObjectURL: vi.fn(() => "blob:test"),
      revokeObjectURL: vi.fn(),
    }),
  );
  vi.spyOn(Math, "random").mockReturnValue(0);
  mocks.prepare.mockImplementation((_file, _maxSide, _crop, callback: () => void) => {
    compress = callback;
    return new Promise<Blob>((resolve) => {
      finishPrepare = resolve;
    });
  });
  mocks.upload.mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        finishUpload = resolve;
        rejectUpload = reject;
      }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function open() {
  const client = new QueryClient();
  const { container } = render(
    <QueryClientProvider client={client}>
      <Upload />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText("Bin photograph"), {
    target: { files: [new File(["test"], "bin.jpg", { type: "image/jpeg" })] },
  });
  fireEvent.change(screen.getByLabelText("Bin name"), { target: { value: "Test bin" } });
  fireEvent.change(screen.getByLabelText("Town or city"), { target: { value: "Weybridge" } });
  fireEvent.change(screen.getByLabelText("Country"), { target: { value: "United Kingdom" } });
  fireEvent.change(screen.getByLabelText(/Caption/), { target: { value: "A very good bin" } });
  fireEvent.change(screen.getByLabelText("Category"), { target: { value: "bring_banks" } });
  await act(async () => {});
  return container.querySelector("form")!;
}

describe("bin upload progress", () => {
  it("tracks real stages, guards duplicate submissions and confirms only after saving", async () => {
    const form = await open();
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(mocks.prepare).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Getting your bin date-ready…")).toBeInTheDocument();
    expect(screen.queryByLabelText("Bin name")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Submit for approval" })).not.toBeInTheDocument();
    expect(screen.getByText(/Keep this page open/)).toBeInTheDocument();
    expect(mocks.upload).not.toHaveBeenCalled();
    act(() => compress());
    expect(screen.getByText("A little makeover never hurt…")).toBeInTheDocument();
    await act(async () => finishPrepare(photo));
    expect(screen.getByText("Sending unsolicited bin pics…")).toBeInTheDocument();
    expect(mocks.upload).toHaveBeenCalledTimes(1);
    const data = mocks.upload.mock.calls[0]?.[0].data as FormData;
    expect(data.get("title")).toBe("Test bin");
    expect((data.get("photo") as File).type).toBe("image/webp");
    expect(mocks.haptic).not.toHaveBeenCalled();
    await act(async () => finishUpload({ saved: true }));
    expect(screen.getByText("Submitted for moderation")).toBeInTheDocument();
    expect(screen.getByText(/awaiting approval/)).toBeInTheDocument();
    expect(mocks.haptic).toHaveBeenCalledWith("upload");
    expect(screen.getByRole("link", { name: "See My OnlyBins" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Upload another bin" }));
    expect(screen.getByLabelText("Bin name")).toHaveValue("");
    expect(screen.getByLabelText("Town or city")).toHaveValue("");
    expect(screen.getByLabelText("Country")).toHaveValue("");
    expect(screen.getByLabelText("Category")).toHaveValue("recycling");
    expect(screen.getByLabelText(/Caption/)).toHaveValue("");
    expect(screen.getByRole("button", { name: "Choose photograph" })).toBeInTheDocument();
    expect(screen.queryByAltText("Selected photograph preview")).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });

  it("retains the form and permits retry if the upload fails", async () => {
    const form = await open();
    fireEvent.submit(form);
    await act(async () => finishPrepare(photo));
    await act(async () => rejectUpload(new Error("Could not store your photo. Please try again.")));
    expect(screen.getByRole("alert")).toHaveTextContent("Well, that was rubbish.");
    expect(screen.getByRole("alert")).toHaveTextContent("Could not store your photo.");
    expect(screen.queryByLabelText("Bin name")).not.toBeInTheDocument();
    expect(mocks.haptic).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Retry upload" }));
    expect(mocks.prepare).toHaveBeenCalledTimes(2);
    await act(async () => finishPrepare(photo));
    const retried = mocks.upload.mock.calls[1]?.[0].data as FormData;
    expect(retried.get("title")).toBe("Test bin");
    expect(retried.get("city")).toBe("Weybridge");
    await act(async () => finishUpload({ saved: true }));
    expect(screen.getByText("Submitted for moderation")).toBeInTheDocument();
  });

  it("does not start uploading if photo preparation fails", async () => {
    mocks.prepare.mockRejectedValueOnce(new Error("That file couldn’t be read as a photograph."));
    const form = await open();
    await act(async () => fireEvent.submit(form));
    expect(screen.getByRole("alert")).toHaveTextContent("couldn’t be read as a photograph");
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Bin name")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to upload fields" }));
    expect(screen.getByLabelText("Bin name")).toHaveValue("Test bin");
    expect(screen.getByLabelText("Town or city")).toHaveValue("Weybridge");
    expect(screen.getByLabelText("Country")).toHaveValue("United Kingdom");
    expect(screen.getByAltText("Selected photograph preview")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit for approval" })).toBeEnabled();
    fireEvent.change(screen.getByLabelText("Bin name"), { target: { value: "Edited bin" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit for approval" }));
    await act(async () => finishPrepare(photo));
    const corrected = mocks.upload.mock.calls[0]?.[0].data as FormData;
    expect(corrected.get("title")).toBe("Edited bin");
  });
});
