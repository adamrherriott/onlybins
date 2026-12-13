import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UploadMap from "@/components/upload-map";
import type { BinLocation } from "@/lib/bin-location";
import type { Camera } from "@/lib/globe";
import type { Point } from "@/lib/map-places";

const mock = vi.hoisted(() => ({
  area: vi.fn(),
  locate: vi.fn(),
  town: vi.fn(),
}));
vi.mock("@/lib/map-area.functions", () => ({ getMapArea: mock.area }));
vi.mock("@/lib/map-lookup", async (original) => ({
  ...(await original<typeof import("@/lib/map-lookup")>()),
  townForPoint: mock.town,
}));
vi.mock("@/components/local-map", () => ({
  default: ({
    initialView,
    pin,
    onPick,
  }: {
    initialView: Camera;
    pin: Point | null;
    onPick: (point: Point) => void;
  }) => (
    <button
      type="button"
      data-centre={initialView.centre.join(",")}
      data-pin={pin?.join(",")}
      onClick={() => onPick([-0.456, 51.37])}
    >
      Drop pin
    </button>
  ),
}));

const save = vi.fn();
const town = { city: "Weybridge", country: "United Kingdom" };
const open = (initial: BinLocation = { city: "", country: "" }) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UploadMap
        title="Test"
        initial={initial}
        photoPin={!!initial.pin}
        onClose={vi.fn()}
        onSave={save}
      />
    </QueryClientProvider>,
  );
const button = (name: string) => screen.getByRole("button", { name });
const position = { coords: { longitude: -0.45512, latitude: 51.36901, accuracy: 35 } };

beforeEach(() => {
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition: mock.locate } });
  mock.area.mockResolvedValue([-1, 53]);
  mock.town.mockResolvedValue(town);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("choosing a location during upload", () => {
  it("hides map focus for touch and wheel gestures and restores it for the keyboard", async () => {
    open();
    const map = await screen.findByText("Drop pin");
    const dialog = screen.getByRole("dialog");
    fireEvent.pointerDown(map, { pointerType: "touch" });
    expect(dialog).toHaveAttribute("data-map-pointer");
    fireEvent.keyDown(map, { key: "ArrowRight" });
    expect(dialog).not.toHaveAttribute("data-map-pointer");
    fireEvent.wheel(map, { deltaY: 100 });
    expect(dialog).toHaveAttribute("data-map-pointer");
    fireEvent.keyDown(document, { key: "Tab" });
    expect(dialog).not.toHaveAttribute("data-map-pointer");
  });

  it("starts on the map without a pin or a permission prompt and only saves an explicit choice", async () => {
    open();
    const map = await screen.findByText("Drop pin");
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(map).toHaveAttribute("data-centre", "-1,53");
    expect(mock.locate).not.toHaveBeenCalled();
    expect(button("Use location")).toBeDisabled();
    mock.locate.mockImplementation((success) => success(position));
    fireEvent.click(button("Use my location"));
    expect(map).toHaveAttribute("data-centre", "-0.4554,51.369");
    expect(map).not.toHaveAttribute("data-pin");
    expect(button("Use location")).toBeDisabled();
    fireEvent.click(map);
    await screen.findByText("Weybridge, United Kingdom");
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(button("Use location"));
    expect(save).toHaveBeenCalledWith({ ...town, pin: [-0.456, 51.37] });
  });

  it("keeps the pin when GPS is denied and the place directory is offline", async () => {
    mock.locate.mockImplementation((_, failure) => failure());
    mock.town.mockRejectedValue(new Error("offline"));
    open();
    const map = await screen.findByText("Drop pin");
    fireEvent.click(button("Use my location"));
    expect(screen.getByText(/Location unavailable/)).toBeVisible();
    fireEvent.click(map);
    await screen.findByText("Pin placed");
    fireEvent.click(button("Use location"));
    expect(save).toHaveBeenCalledWith({ city: "", country: "", pin: [-0.456, 51.37] });
  });

  it("ignores delayed device and network hints after manual placement", async () => {
    let resolveArea!: (point: Point) => void;
    const area = new Promise<Point>((resolve) => {
      resolveArea = resolve;
    });
    mock.area.mockReturnValue(area);
    open();
    const map = await screen.findByText("Drop pin");
    const centre = map.getAttribute("data-centre");
    fireEvent.click(button("Use my location"));
    fireEvent.click(map);
    await screen.findByText("Weybridge, United Kingdom");
    await act(async () => {
      mock.locate.mock.calls[0]![0](position);
      resolveArea([2, 3]);
      await area;
    });
    expect(map.getAttribute("data-centre")).toBe(centre);
    expect(map).toHaveAttribute("data-pin", "-0.456,51.37");
  });

  it("opens on the photo without a network hint and can discard its coordinates", async () => {
    open({ ...town, pin: [-0.4554, 51.369] });
    const map = await screen.findByText("Drop pin");
    expect(map).toHaveAttribute("data-centre", "-0.4554,51.369");
    expect(mock.area).not.toHaveBeenCalled();
    expect(mock.locate).not.toHaveBeenCalled();
    fireEvent.click(button("Use town only"));
    fireEvent.click(button("Use location"));
    expect(save).toHaveBeenCalledWith({ ...town, pin: null });
  });
});
