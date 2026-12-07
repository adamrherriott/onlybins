import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const origin = "https://onlybins.app";
const binId = "d1476d3e-b251-4645-a420-828d2f58616d";
const worker = readFileSync(resolve("public/push-sw.js"), "utf8");

function receive(path: string) {
  const handlers = new Map<string, (event: unknown) => void>();
  const showNotification = vi.fn();
  runInNewContext(worker, {
    URL,
    self: {
      location: { origin },
      registration: { showNotification },
      addEventListener: (name: string, handler: (event: unknown) => void) => {
        handlers.set(name, handler);
      },
    },
  });
  handlers.get("push")?.({
    data: {
      json: () => ({ title: "OnlyBins", body: "Meet the winner.", path }),
    },
    waitUntil: vi.fn(),
  });
  return showNotification.mock.calls[0]?.[1];
}

describe("push notification photos", () => {
  it("uses the public thumbnail and links to the featured bin", () => {
    expect(receive(`/bin/${binId}`)).toMatchObject({
      image: `${origin}/api/public/bin-photo/${binId}?size=thumbnail`,
      data: { url: `${origin}/bin/${binId}` },
    });
  });

  it("leaves ordinary and off-site destinations without a photo", () => {
    expect(receive("/binboard")).not.toHaveProperty("image");
    expect(receive(`https://example.com/bin/${binId}`)).toMatchObject({
      data: { url: `${origin}/` },
    });
    expect(receive(`https://example.com/bin/${binId}`)).not.toHaveProperty(
      "image",
    );
  });
});
