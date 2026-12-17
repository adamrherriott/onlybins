import { describe, expect, it, vi } from "vitest";
import { isMainSectionChange, installMainNavigationMotion } from "@/lib/main-navigation-motion";
import type { AnyRouter } from "@tanstack/react-router";

describe("main section motion", () => {
  it("only animates between different main pages, not query tabs, initial loads or profiles", () => {
    expect(isMainSectionChange("/", "/binboard")).toBe(true);
    expect(isMainSectionChange("/binboard/", "/my-onlybins")).toBe(true);
    expect(isMainSectionChange("/binboard/", "/binboard")).toBe(false);
    expect(isMainSectionChange("/", "/bin/bin1")).toBe(false);
    expect(isMainSectionChange("/bin/bin1", "/")).toBe(false);
    expect(isMainSectionChange(undefined, "/map")).toBe(false);
  });

  it("reveals only the content, cancels interrupted motion and honours reduced motion", () => {
    const events: Record<string, (event: unknown) => void> = {};
    const router = {
      subscribe: (name: string, callback: (event: unknown) => void) => {
        events[name] = callback;
      },
    } as unknown as Pick<AnyRouter, "subscribe">;
    const content = document.createElement("div");
    content.dataset["mainSectionContent"] = "";
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }));
    Object.defineProperty(content, "animate", { value: animate });
    document.body.append(content);
    const reduced = vi.spyOn(window, "matchMedia");
    try {
      installMainNavigationMotion(router);
      const event = { fromLocation: { pathname: "/" }, toLocation: { pathname: "/map" } };
      events["onRendered"]!(event);
      expect(animate).toHaveBeenCalledOnce();
      events["onBeforeNavigate"]!({});
      expect(cancel).toHaveBeenCalledOnce();
      reduced.mockReturnValue({ matches: true } as MediaQueryList);
      events["onRendered"]!(event);
      expect(animate).toHaveBeenCalledOnce();
    } finally {
      content.remove();
      reduced.mockRestore();
    }
  });
});
