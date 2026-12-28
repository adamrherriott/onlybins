import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PhotoImage } from "@/components/photo-image";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("photo loading", () => {
  it("renders a real, visible SSR image with its original URL and dimensions", () => {
    const html = renderToString(
      <PhotoImage
        src="/api/public/bin-photo/test?size=thumbnail"
        alt="Test bin"
        loading="lazy"
        width={80}
        height={90}
      />,
    );
    expect(html).toContain('src="/api/public/bin-photo/test?size=thumbnail"');
    expect(html).toContain('alt="Test bin"');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('width="80"');
    expect(html).toContain('height="90"');
    expect(html).not.toContain("opacity:0");
  });

  it.each([false, true])(
    "reveals a delayed image only when motion is allowed (reduced: %s)",
    (reduced) => {
      vi.spyOn(window, "matchMedia").mockReturnValue({ matches: reduced } as MediaQueryList);
      vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(false);
      const onLoad = vi.fn();
      render(<PhotoImage src="/thumbnail" alt="Bin" onLoad={onLoad} />);
      const image = screen.getByRole("img", { name: "Bin" });
      const animate = vi.fn();
      Object.defineProperty(image, "animate", { value: animate });
      Object.defineProperty(image, "naturalWidth", { value: 80 });
      fireEvent.load(image);
      expect(onLoad).toHaveBeenCalledOnce();
      expect(animate).toHaveBeenCalledTimes(reduced ? 0 : 1);
      fireEvent.load(image);
      expect(animate).toHaveBeenCalledTimes(reduced ? 0 : 1);
    },
  );

  it("skips cached images and reports failed cached and newly failed images", () => {
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
    const width = vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(80);
    const unavailable = vi.fn();
    const { rerender } = render(<PhotoImage src="/cached" alt="Bin" onUnavailable={unavailable} />);
    const image = screen.getByRole("img");
    const animate = vi.fn();
    Object.defineProperty(image, "animate", { value: animate });
    fireEvent.load(image);
    expect(animate).not.toHaveBeenCalled();
    expect(unavailable).not.toHaveBeenCalled();
    width.mockReturnValue(0);
    rerender(<PhotoImage src="/missing" alt="Bin" onUnavailable={unavailable} />);
    expect(unavailable).toHaveBeenCalledOnce();
    fireEvent.error(screen.getByRole("img"));
    expect(unavailable).toHaveBeenCalledTimes(2);
  });
});
